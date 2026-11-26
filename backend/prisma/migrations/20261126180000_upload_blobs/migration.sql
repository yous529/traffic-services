-- Uploaded files move from the local disk into Postgres, so the API keeps no
-- state on disk (free hosting has none). Existing local uploads are not carried
-- over: re-run the seed after applying this migration in development.
ALTER TABLE "Upload" DROP COLUMN "storagePath";

CREATE TABLE "UploadBlob" (
    "uploadId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "UploadBlob_pkey" PRIMARY KEY ("uploadId")
);

ALTER TABLE "UploadBlob" ADD CONSTRAINT "UploadBlob_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "Upload"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same 5 MB limit as the API enforces.
ALTER TABLE "UploadBlob" ADD CONSTRAINT upload_blob_size CHECK (octet_length(data) > 0 AND octet_length(data) <= 5242880);
