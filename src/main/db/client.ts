import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
type SqliteValue=null|number|bigint|string|Uint8Array;
interface Statement{run(...params:SqliteValue[]):unknown;get(...params:SqliteValue[]):unknown;all(...params:SqliteValue[]):unknown[]}
export interface SqliteDatabase{prepare(sql:string):Statement;exec(sql:string):void;close():void;pragma(sql:string):void;transaction<T>(operation:()=>T):()=>T}
class CompatibleDatabase implements SqliteDatabase{
 private readonly database:DatabaseSync;private transactionDepth=0;
 constructor(filename:string){this.database=new DatabaseSync(filename)}
 prepare(sql:string){return this.database.prepare(sql)} exec(sql:string){this.database.exec(sql)} close(){this.database.close()} pragma(sql:string){this.database.exec(`PRAGMA ${sql}`)}
 transaction<T>(operation:()=>T){return()=>{const depth=this.transactionDepth++;const savepoint=`ledger_sp_${depth}`;this.database.exec(depth===0?'BEGIN IMMEDIATE':`SAVEPOINT ${savepoint}`);try{const result=operation();this.database.exec(depth===0?'COMMIT':`RELEASE SAVEPOINT ${savepoint}`);return result}catch(error){this.database.exec(depth===0?'ROLLBACK':`ROLLBACK TO SAVEPOINT ${savepoint}`);throw error}finally{this.transactionDepth--}}}
}
let sqlite:SqliteDatabase|undefined;
const schemaV2=`
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY,name TEXT NOT NULL,locale TEXT NOT NULL,currency TEXT NOT NULL,timezone TEXT NOT NULL,fiscal_year_start_month INTEGER NOT NULL,created_at TEXT NOT NULL,updated_at TEXT);
CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),code TEXT NOT NULL,name TEXT NOT NULL,class TEXT NOT NULL CHECK(class IN ('asset','liability','equity','income','expense')),subtype TEXT NOT NULL,user_type TEXT CHECK(user_type IN ('cash','debit_card','credit_card','virtual','investment','receivable','payable')),currency TEXT NOT NULL,note TEXT,color TEXT,icon TEXT,exclude_from_total INTEGER NOT NULL DEFAULT 0,system_role TEXT,is_system INTEGER NOT NULL DEFAULT 0,is_archived INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT,UNIQUE(workspace_id,code));
CREATE TABLE IF NOT EXISTS categories(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),backing_account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id),name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('income','expense')),icon TEXT,color TEXT,is_archived INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT,UNIQUE(workspace_id,kind,name));
CREATE TABLE IF NOT EXISTS journal_entries(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),date TEXT NOT NULL,type TEXT NOT NULL,description TEXT NOT NULL,note TEXT,reference TEXT,tags TEXT NOT NULL DEFAULT '[]',currency TEXT NOT NULL,amount TEXT NOT NULL,source_id TEXT,reconciled INTEGER NOT NULL DEFAULT 0,deleted_at TEXT,superseded_by_id TEXT,reverses_entry_id TEXT,created_at TEXT NOT NULL,updated_at TEXT);
CREATE TABLE IF NOT EXISTS journal_lines(id TEXT PRIMARY KEY,journal_id TEXT NOT NULL REFERENCES journal_entries(id),account_id TEXT NOT NULL REFERENCES accounts(id),currency TEXT NOT NULL,debit TEXT NOT NULL,credit TEXT NOT NULL,memo TEXT);
CREATE TABLE IF NOT EXISTS contacts(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),name TEXT NOT NULL,type TEXT NOT NULL,email TEXT,phone TEXT,address TEXT,is_archived INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT);
CREATE TABLE IF NOT EXISTS tax_rates(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),name TEXT NOT NULL,rate TEXT NOT NULL,mode TEXT NOT NULL,payable_account_id TEXT,receivable_account_id TEXT,is_archived INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT);
CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),kind TEXT NOT NULL,number TEXT NOT NULL,contact_id TEXT NOT NULL REFERENCES contacts(id),issue_date TEXT NOT NULL,due_date TEXT NOT NULL,currency TEXT NOT NULL,subtotal TEXT NOT NULL,tax_total TEXT NOT NULL,total TEXT NOT NULL,status TEXT NOT NULL,note TEXT,journal_id TEXT NOT NULL,payment_journal_id TEXT,deleted_at TEXT,created_at TEXT NOT NULL,updated_at TEXT,UNIQUE(workspace_id,number));
CREATE TABLE IF NOT EXISTS document_lines(id TEXT PRIMARY KEY,document_id TEXT NOT NULL REFERENCES documents(id),description TEXT NOT NULL,category_id TEXT NOT NULL REFERENCES categories(id),quantity TEXT NOT NULL,unit_price TEXT NOT NULL,tax_rate_id TEXT,net_amount TEXT NOT NULL,tax_amount TEXT NOT NULL,total TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS recurring_rules(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),name TEXT NOT NULL,frequency TEXT NOT NULL,interval_value INTEGER NOT NULL,next_due_date TEXT NOT NULL,template TEXT NOT NULL,is_active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT);
CREATE TABLE IF NOT EXISTS recurring_occurrences(id TEXT PRIMARY KEY,rule_id TEXT NOT NULL REFERENCES recurring_rules(id),due_date TEXT NOT NULL,status TEXT NOT NULL,journal_id TEXT,created_at TEXT NOT NULL,UNIQUE(rule_id,due_date));
CREATE TABLE IF NOT EXISTS budgets(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),category_id TEXT NOT NULL REFERENCES categories(id),period TEXT NOT NULL,start_date TEXT NOT NULL,planned_amount TEXT NOT NULL,currency TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT,UNIQUE(workspace_id,category_id,period,start_date));
CREATE TABLE IF NOT EXISTS attachments(id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,journal_id TEXT NOT NULL,original_name TEXT NOT NULL,stored_name TEXT NOT NULL,mime_type TEXT NOT NULL,size INTEGER NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit_log(id TEXT PRIMARY KEY,workspace_id TEXT,entity_type TEXT NOT NULL,entity_id TEXT NOT NULL,action TEXT NOT NULL,old_value TEXT,new_value TEXT,note TEXT,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS webauthn_credentials(id TEXT PRIMARY KEY,public_key TEXT NOT NULL,counter INTEGER NOT NULL,transports TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS journal_entries_workspace_date ON journal_entries(workspace_id,date);
CREATE INDEX IF NOT EXISTS journal_lines_journal ON journal_lines(journal_id);
CREATE INDEX IF NOT EXISTS journal_lines_account ON journal_lines(account_id);
CREATE INDEX IF NOT EXISTS audit_workspace_created ON audit_log(workspace_id,created_at);
PRAGMA user_version=2;`;
export function openDatabase(userDataPath:string){
 if(sqlite)return{sqlite};fs.mkdirSync(userDataPath,{recursive:true});const filename=path.join(userDataPath,'elite-ledger.sqlite');
 if(fs.existsSync(filename)){const probe=new DatabaseSync(filename);const version=Number((probe.prepare('PRAGMA user_version').get() as {user_version?:number})?.user_version??0);probe.close();if(version===1)throw new Error('This installation uses an older database format. Your database and attachments have not been changed. Back up your application data and use the earlier version until a migration is available.');if(version>2)throw new Error('This database was created by a newer version. Your data has not been changed.');}
 sqlite=new CompatibleDatabase(filename);sqlite.pragma('journal_mode=WAL');sqlite.pragma('busy_timeout=5000');sqlite.exec(schemaV2);return{sqlite};
}
export function getSqlite(){if(!sqlite)throw new Error('Database has not been initialized');return sqlite}
export function closeDatabase(){sqlite?.close();sqlite=undefined}
