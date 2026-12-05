# BCE migration — 2026-12-05

User requested moving ALL current Repository code into BCE and removing Repository. Current source had 7 repositories (Account, Cart, Catalog, Inventory, Order, Promotion, Return), not the 4 named in pasted CS0246 log.

Changes:
- Moved unchanged persistence SQL/parameter order into 21 owning Entity classes; methods use supplied SqlSession and do not open transactions.
- Session identity query/record moved into SessionControl; cart display query into CartControl.
- Taxonomy shared dynamic helper replaced by fixed SQL in DanhMuc/ThuongHieu, preserving original insert/update columns.
- Rewired all Control callers and StockLedger. Removed 7 Repository DI registrations and 7 source files plus empty directory.
- README updated for View → Control → Entity; Infrastructure technical utilities retained.
- No frontend source/schema/business policy changes in this migration.
- Preexisting Boundary Controller→View renames kept. Preexisting SanPham.DatTrangThai formatting change left intact (including trailing whitespace).

Verification:
- node --test tests/bce-architecture.test.js: RED before migration, failed at AuthControl repository dependency; GREEN after migration, 2/2 passed.
- Default Debug build failed copying DLL locked by running .NET Host PID 1744. Did not stop user's server.
- dotnet build backend/ShopGiay.Api/ShopGiay.Api.csproj --no-restore -c Release -o .superpowers/bce-build: PASS, 0 warnings/errors after deleting repositories.
- npm.cmd run build: PASS (1587 modules).
- node --check frontend/scripts/start-system.js and test-integration.js: PASS.
- git diff --check: only preexisting SanPham.DatTrangThai trailing whitespace; not changed.
- Integration task bdaa2pjzu using .superpowers/verify-bce.mjs: PASS 54/54, 0 failures/skips, ~31 seconds. Existing runner created/seeded temporary database and cleaned it plus servers/files afterward (exit 0). Includes OTP, per-area sessions, cart ownership, checkout idempotency, stock, payment expiry, COD, late payments, return/refund/exchange, private proof images, reports and admin permissions. First inline node -e invocation failed due PowerShell quote stripping before tests; replaced with script.
- Independent review agent was stopped by user before producing a final report. Review incomplete; no findings or clean-review verdict received. Do not restart without user request.

Not committed or pushed. Original migration script .superpowers/migrate-bce.mjs is one-shot and must NOT be rerun on migrated source.
