// Contract test: the HTTP repositories against a running API with the seed data.
//   flutter test test/http_contract_test.dart --dart-define=API_URL=http://localhost:4000
// Skipped when API_URL is not given (the normal `flutter test` run stays offline).
import 'package:flutter_test/flutter_test.dart';
import 'package:traffic_core/traffic_core.dart';

const apiUrl = String.fromEnvironment('API_URL');

void main() {
  final skip = apiUrl.isEmpty ? 'set --dart-define=API_URL to run' : null;
  late Repositories repos;

  setUp(() => repos = createHttpRepositories(baseUrl: apiUrl, store: InMemoryKeyValueStore()));

  test('citizen: login outcomes, records and payment parse into the app models', () async {
    expect(await repos.auth.login('0913333333', 'Test1234'), isA<LoginPending>());
    expect(await repos.auth.login('0924444444', 'Test1234'), isA<LoginRejected>());
    expect(await repos.auth.login('أحمد محمد علي الترهوني', 'Test1234'), isA<LoginNeedsPhone>());
    final wrong = await repos.auth.login('0915555555', 'Wrong999');
    expect(wrong, anyOf(isA<LoginInvalid>(), isA<LoginLocked>()));

    final ok = await repos.auth.login('0912345678', 'Test1234');
    expect(ok, isA<LoginSuccess>());
    expect((await repos.auth.currentSession())?.profile.name.first, 'محمد');

    final requests = await repos.licenseRequests.myRequests();
    expect(requests.map((r) => r.type), containsAll([RequestType.newLicense, RequestType.renewal]));
    final issued = requests.firstWhere((r) => r.status == RequestStatus.issued);
    expect(issued.history.first.status, RequestStatus.underReview);
    expect(issued.eyeExam?.result, ExamResult.pass);

    final licenses = await repos.documents.myLicenses();
    expect(licenses.single.qrPayload, startsWith('LYTRF|'));
    expect((await repos.exams.myResults()), isNotEmpty);
    expect((await repos.violations.myViolations()), isNotEmpty);
    expect((await repos.violations.receipts()), isNotEmpty);
    expect((await repos.notifications.list()), isNotEmpty);
    expect((await repos.users.notificationPrefs()).requests, isTrue);
    expect((await repos.settings.get()).emergencyNumber, '1515');
    final laws = await repos.laws.articles(topic: 'speed');
    expect(laws.first.fine, greaterThan(0));
    expect(await repos.laws.topics(), contains('speed'));

    // New features: postponement flag, corrections, phone change, service area.
    expect(requests.where((r) => r.status == RequestStatus.eyeExamScheduled).single.canPostponeExam, isTrue);
    expect(await repos.users.myCorrections(), isA<List<ProfileCorrection>>());
    await expectLater(
      repos.users.requestPhoneChange('0919998877', 'wrong-password1'),
      throwsA(isA<ApiException>().having((e) => e.code, 'code', ApiErrorCode.wrongPassword)),
    );
    await expectLater(
      repos.incidents.report(const IncidentReport(location: GeoPoint(32.1167, 20.0667), description: 'حادث خارج طرابلس للاختبار', hasInjuries: false, photos: [])),
      throwsA(isA<ApiException>().having((e) => e.code, 'code', ApiErrorCode.outsideServiceArea)),
    );

    await repos.auth.logout();
    expect(await repos.auth.currentSession(), isNull);
  }, skip: skip);

  test('officer: lookup, violation and incidents parse into the police models', () async {
    await expectLater(repos.officerAuth.login('20100', 'wrong'), throwsA(isA<ApiException>()));
    final session = await repos.officerAuth.login('20100', 'Officer@2026');
    expect(session.officer.unitName, isNotEmpty);

    expect(await repos.documents.lookupByQr('LYTRF|A1|1|2020-01-01|FORGED'), isA<LookupInvalidCode>());
    expect(await repos.documents.lookupByNumber('A99999999'), isA<LookupNotFound>());
    final found = await repos.documents.lookupByNumber('119950722110');
    expect(found, isA<LookupFound>());
    expect((found as LookupFound).license.status, DocumentStatus.active);

    final article = (await repos.laws.articles()).first;
    final v = await repos.violations.record(ViolationInput(
      holderName: const PersonName(first: 'أحمد', father: 'محمد', grandfather: 'علي', family: 'الترهوني'),
      nationalId: '119950722110',
      articleId: article.id,
      location: const GeoPoint(32.88, 13.19),
    ));
    expect(v.amount, article.fine);
    expect((await repos.violations.officerSummary()).violationsRecorded, greaterThan(0));

    final incoming = await repos.incidents.incoming();
    expect(incoming, isNotEmpty);
    final detail = await repos.incidents.getIncoming(incoming.first.id);
    expect(detail.incidentNo, incoming.first.incidentNo);
  }, skip: skip);
}
