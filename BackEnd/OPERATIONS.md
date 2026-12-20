# 48 Art Center operations

Run the backend from BackEnd so it uses the existing uploads folder. The frontend expects /api on the same origin. Proxy /api to Spring and route other page URLs to index.html. Set ARTSCHOOL_PUBLIC_URL to the public HTTPS origin without a trailing slash before publishing. The local default is http://localhost:5173. Keep Google credentials, DB_PASSWORD and SMTP credentials outside the repository.

## Email

Confirm the SMTP sender can deliver to a test inbox. Register, open the confirmation link and press Verify email. Check Profile, request a password reset and verify that the previous login has been revoked. Both types of links expire after 30 minutes. Users may sign in before verification.

## Daily backups

The running backend checks after a minute and hourly after that. It writes one ZIP per day in the server user's ArtSchoolBackups folder. The archive contains database.dump and uploads. These contain personal information. Use a private, encrypted volume with sufficient space, restrict access and maintain a protected off-machine copy. Archives are retained until manually removed. Set ARTSCHOOL_BACKUPS_FOLDER to select that private location. Set ARTSCHOOL_BACKUPS_PG_DUMP to the matching PostgreSQL pg_dump executable if automatic discovery fails. Set ARTSCHOOL_BACKUPS_ENABLED=false to disable.

Watch for the completion log and check the first archive. To rehearse recovery, extract a copy into a private temporary directory. Run pg_restore --list database.dump and then pg_restore --exit-on-error --no-owner --dbname=EMPTY_TEST_DB database.dump with a newly created, isolated database. Compare counts and verify the corresponding uploads open using a test backend with outbound email and translation disabled. Avoid new uploads during a recovery. Database and file copies are taken sequentially. Keep the originals until recovery has been checked.

## Before publishing

Review privacy and terms text against the school's actual practices, including guardian permission for student work. Set up HTTPS, restrict management access and verify the site in both languages. The store remains a preview.