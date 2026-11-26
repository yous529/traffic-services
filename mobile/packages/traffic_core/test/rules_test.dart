import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:traffic_core/traffic_core.dart';

import 'helpers.dart';

void main() {
  testWidgets('formatting follows spec §0.3', (tester) async {
    await pumpApp(tester, const SizedBox());
    final f = Fmt(l10n(tester));
    expect(f.money(150), '150.000 د.ل');
    expect(f.date(DateTime(2026, 11, 25)), '25/11/2026');
    expect(f.time(DateTime(2026, 1, 1, 10, 30)), '10:30 ص');
    expect(f.time(DateTime(2026, 1, 1, 12, 5)), '12:05 م');
    expect(f.time(DateTime(2026, 1, 1, 0, 5)), '12:05 ص');
  });

  testWidgets('business rules of spec §0.8', (tester) async {
    await pumpApp(tester, const SizedBox());
    final v = Validators(l10n(tester));
    expect(v.nationalId('119980314527'), isNull);
    expect(v.nationalId('319980314527'), isNotNull);
    expect(v.nationalId('11998031452'), isNotNull);
    expect(genderFromNationalId('2...'), Gender.female);
    expect(genderFromNationalId('1...'), Gender.male);
    expect(v.phone('0912345678'), isNull);
    expect(v.phone('0812345678'), isNotNull);
    expect(v.password('abcdefg1'), isNull);
    expect(v.password('abcdefgh'), isNotNull);
    expect(v.confirm(() => 'Test1234')('Test1235'), isNotNull);
    expect(ageOn(DateTime(2005, 12, 1), DateTime(2026, 11, 26)), 20);
  });

  test('ENUM wire values match spec §0.7 verbatim', () {
    expect(RequestStatus.values.map((s) => s.wire), [
      'UNDER_REVIEW', 'REJECTED', 'EYE_EXAM_SCHEDULED', 'EYE_EXAM_FAILED', 'DRIVING_EXAM_SCHEDULED',
      'DRIVING_EXAM_FAILED', 'AWAITING_ISSUANCE', 'ISSUED', 'ACTIVATED',
    ]);
    expect(FileType.values.map((s) => s.wire),
        ['ID_OR_PASSPORT', 'BIRTH_CERT', 'RESIDENCE_CERT', 'PERSONAL_PHOTO', 'CRIMINAL_RECORD_CERT', 'PAPER_LICENSE']);
    expect(AccountStatus.values.map((s) => s.wire), ['PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED']);
    expect(RequestType.values.map((s) => s.wire), ['NEW', 'RENEWAL', 'CONVERSION']);
  });

  test('mock login: pending, rejected, ambiguous name, lockout', () async {
    MockConfig.minDelayMs = 0;
    MockConfig.maxDelayMs = 0;
    final db = MockBackend();
    final auth = MockAuthRepository(db);
    expect(await auth.login('0913333333', 'Test1234'), isA<LoginPending>());
    expect(await auth.login('0924444444', 'Test1234'), isA<LoginRejected>());
    expect(await auth.login('أحمد محمد علي الترهوني', 'Test1234'), isA<LoginNeedsPhone>());
    expect(await auth.login('أحمد محمد علي الترهوني', 'Test1234', phone: '0921111111'), isA<LoginSuccess>());
    for (var i = 0; i < 4; i++) {
      expect(await auth.login('0912345678', 'wrong'), isA<LoginInvalid>());
    }
    expect(await auth.login('0912345678', 'wrong'), isA<LoginLocked>());
    expect(await auth.login('0912345678', 'Test1234'), isA<LoginLocked>());
  });

  test('QR signature detects forged codes', () {
    final good = mockQrFor('A00400107', '119980314527', DateTime(2021, 6, 10));
    expect(verifyQr(good), 'A00400107');
    expect(verifyQr(good.replaceFirst('A00400107', 'A00400108')), isNull);
    expect(verifyQr('not a licence'), isNull);
  });
}
