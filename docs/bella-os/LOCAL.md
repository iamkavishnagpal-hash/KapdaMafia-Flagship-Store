# Run BELLA Business OS locally

Use the `bella-os` branch of KapdaMafia-Flagship-Store. Install from the checked-in lockfile with `npm ci`. Validation used Node 26 on Windows. The application and SQLite use local storage. This slice needs no paid SaaS or cloud model. Hosting, devices, and optional communications, payments, and shipping services carry their own costs.

## Synthetic preview on Windows

```powershell
$env:BELLA_OS_DEMO = '1'
npm run dev -- --webpack --hostname 127.0.0.1 --port 43117
```

Open [BELLA sign-in](http://127.0.0.1:43117/os/login) and use **Fill Owner** or **Fill Cashier**. With no explicit data path, the demo uses `data/bella_os_demo.db` and `data/demo-backups/`. Keep these files local.

## Empty workspace and owner

Stop the demo before starting the owner workspace. Browser cookies are shared across ports on the same hostname. Unset `BELLA_OS_DEMO`. Set `BELLA_OS_DB_PATH` to the intended private SQLite file and `BELLA_OS_BACKUP_DIR` to the snapshot folder. The first-owner CLI takes a password on stdin or through the local secret environment variable `BELLA_OS_BOOTSTRAP_PASSWORD`. Use the CLI help for required business, state, and location fields.

```powershell
node scripts/run-bella-ts.cjs scripts/bootstrap-bella-os.ts --help
```

Run the bootstrap command once with the owner and retail business details. Sign in with that owner and open **Inventory → Import catalog**. Download the CSV headers, fill one row per new SKU, and preview the file. Monetary inputs are whole paise and tax rates use basis points. Opening units and valuation are shown before posting.

For a loopback production build, run `npm run build`, set `BELLA_OS_PRIVATE_RUNTIME=1` for the private listener only, and run `npm run start -- --hostname 127.0.0.1`. Keep private runtime settings and databases out of any storefront deployment. This checkpoint does not define a LAN or internet exposure topology.

## Backup and offline restore drill

In **Settings**, an owner with access to every workspace can create a snapshot. The application writes the database and a sibling manifest to its configured backup directory. To verify a snapshot as the machine operator:

```powershell
node scripts/restore-bella-backup.cjs <snapshot.db> <fresh-isolated-target.db>
```

Use an existing trusted target directory and a new filename. The command verifies the manifest and ledger before publishing the restored file. The active database stays in place. These are plaintext local snapshots. Encrypted off-site retention, media backups, scheduled jobs, and disaster recovery cutover remain release work.
