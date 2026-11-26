import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
dotenv.config();

let mysqlPool = null;
let mysqlHealthy = null; // null = untried, true = connected, false = failed

const adminPass1 = process.env.ADMIN_PASSWORD || 'adminnexora44';
const adminEmail1 = (process.env.ADMIN_EMAIL || 'admin44@gmail.com').toLowerCase();
const adminName1 = process.env.ADMIN_NAME || 'Bank Administrator';

const adminPass2 = 'admin12345678';
const adminEmail2 = 'admin@nexora.local';
const adminName2 = 'Demo Administrator';

// Pre-seeded in-memory store for instant serverless / demo execution on Vercel
const memoryStore = {
  users: [
    {
      user_id: 1,
      full_name: adminName1,
      email: adminEmail1,
      password_hash: bcrypt.hashSync(adminPass1, 10),
      role: 'admin',
      is_active: 1,
      created_at: new Date().toISOString()
    },
    {
      user_id: 2,
      full_name: adminName2,
      email: adminEmail2,
      password_hash: bcrypt.hashSync(adminPass2, 10),
      role: 'admin',
      is_active: 1,
      created_at: new Date().toISOString()
    }
  ],
  branches: [
    { branch_id: 1, ifsc_code: "SBIN0000300", branch_name: "Nariman Point Branch", city: "Mumbai", state: "Maharashtra" },
    { branch_id: 2, ifsc_code: "SBIN0000691", branch_name: "Connaught Place Branch", city: "New Delhi", state: "Delhi" },
    { branch_id: 3, ifsc_code: "HDFC0000053", branch_name: "Indiranagar Branch", city: "Bengaluru", state: "Karnataka" },
    { branch_id: 4, ifsc_code: "ICIC0000007", branch_name: "FC Road Branch", city: "Pune", state: "Maharashtra" },
    { branch_id: 5, ifsc_code: "PUNB0001200", branch_name: "Anna Salai Branch", city: "Chennai", state: "Tamil Nadu" }
  ],
  customers: [
    { customer_id: 1, pan_number: "ABCDE1234F", first_name: "Aarav", last_name: "Sharma", phone: "+919820112233", email: "aarav.sharma@example.com", address: "Flat 402, Sea Green Apts, Worli, Mumbai" },
    { customer_id: 2, pan_number: "BCDEF2345G", first_name: "Pooja", last_name: "Verma", phone: "+919811223344", email: "pooja.verma@example.com", address: "B-12, Green Park Extension, New Delhi" },
    { customer_id: 3, pan_number: "CDEFG3456H", first_name: "Rohan", last_name: "Iyer", phone: "+919845334455", email: "rohan.iyer@example.com", address: "74, 4th Cross, Indiranagar, Bengaluru" },
    { customer_id: 4, pan_number: "DEFGH4567I", first_name: "Sneha", last_name: "Patil", phone: "+919890445566", email: "sneha.patil@example.com", address: "15, Prabhat Road, Lane 3, Pune" },
    { customer_id: 5, pan_number: "EFGHI5678J", first_name: "Vikram", last_name: "Mehta", phone: "+919821556677", email: "vikram.mehta@example.com", address: "21, Marine Drive, Churchgate, Mumbai" },
    { customer_id: 6, pan_number: "FGHIJ6789K", first_name: "Ananya", last_name: "Reddy", phone: "+919840667788", email: "ananya.reddy@example.com", address: "88, TTK Road, Alwarpet, Chennai" }
  ],
  accounts: [
    { account_number: 1001000101, customer_id: 1, branch_id: 1, account_type: "Savings", balance: 85000.00, status: "Active", opened_at: "2025-01-15 10:30:00" },
    { account_number: 1001000102, customer_id: 1, branch_id: 1, account_type: "Current", balance: 250000.00, status: "Active", opened_at: "2025-02-01 11:15:00" },
    { account_number: 1001000201, customer_id: 2, branch_id: 2, account_type: "Savings", balance: 42000.50, status: "Active", opened_at: "2025-02-10 14:00:00" },
    { account_number: 1001000301, customer_id: 3, branch_id: 3, account_type: "Savings", balance: 195000.00, status: "Active", opened_at: "2025-03-05 09:45:00" },
    { account_number: 1001000302, customer_id: 3, branch_id: 3, account_type: "Fixed Deposit", balance: 500000.00, status: "Active", opened_at: "2025-03-06 16:20:00" },
    { account_number: 1001000401, customer_id: 4, branch_id: 4, account_type: "Savings", balance: 63500.00, status: "Active", opened_at: "2025-03-18 12:10:00" },
    { account_number: 1001000501, customer_id: 5, branch_id: 1, account_type: "Current", balance: 1250000.00, status: "Active", opened_at: "2025-04-02 15:30:00" },
    { account_number: 1001000601, customer_id: 6, branch_id: 5, account_type: "Savings", balance: 12000.00, status: "Dormant", opened_at: "2024-11-20 10:00:00" }
  ],
  loans: [
    { loan_id: 1, customer_id: 1, branch_id: 1, loan_type: "Home", principal_amount: 4500000.00, interest_rate: 8.50, tenure_months: 240, status: "Active", sanctioned_at: "2025-02-15 12:00:00" },
    { loan_id: 2, customer_id: 3, branch_id: 3, loan_type: "Auto", principal_amount: 850000.00, interest_rate: 9.25, tenure_months: 60, status: "Active", sanctioned_at: "2025-03-12 15:45:00" },
    { loan_id: 3, customer_id: 4, branch_id: 4, loan_type: "Education", principal_amount: 1200000.00, interest_rate: 9.00, tenure_months: 84, status: "Active", sanctioned_at: "2025-04-01 10:30:00" },
    { loan_id: 4, customer_id: 5, branch_id: 1, loan_type: "Personal", principal_amount: 300000.00, interest_rate: 11.75, tenure_months: 36, status: "Active", sanctioned_at: "2025-04-18 17:15:00" }
  ],
  transactions: [
    { transaction_id: 1, from_account: null, to_account: 1001000101, amount: 50000.00, transaction_type: "Deposit", status: "Success", date: "16-01-2025 11:00" },
    { transaction_id: 2, from_account: 1001000101, to_account: 1001000201, amount: 15000.00, transaction_type: "Transfer", status: "Success", date: "15-02-2025 14:30" },
    { transaction_id: 3, from_account: 1001000201, to_account: null, amount: 5000.00, transaction_type: "Withdrawal", status: "Success", date: "20-02-2025 16:45" },
    { transaction_id: 4, from_account: null, to_account: 1001000301, amount: 200000.00, transaction_type: "Deposit", status: "Success", date: "05-03-2025 10:00" },
    { transaction_id: 5, from_account: 1001000301, to_account: 1001000302, amount: 500000.00, transaction_type: "Transfer", status: "Success", date: "06-03-2025 16:00" },
    { transaction_id: 6, from_account: 1001000501, to_account: 1001000401, amount: 35000.00, transaction_type: "Transfer", status: "Success", date: "10-04-2025 11:20" },
    { transaction_id: 7, from_account: 1001000401, to_account: null, amount: 10000.00, transaction_type: "Withdrawal", status: "Success", date: "12-04-2025 18:05" },
    { transaction_id: 8, from_account: 1001000102, to_account: 1001000501, amount: 75000.00, transaction_type: "Transfer", status: "Success", date: "15-04-2025 13:40" }
  ],
  auditLogs: [
    { log_id: 1, account_number: 1001000101, action: "INITIAL_DEPOSIT", old_balance: 0.00, new_balance: 50000.00, date: "16-01-2025 11:00" },
    { log_id: 2, account_number: 1001000101, action: "TRANSFER_DEBIT", old_balance: 100000.00, new_balance: 85000.00, date: "15-02-2025 14:30" },
    { log_id: 3, account_number: 1001000201, action: "TRANSFER_CREDIT", old_balance: 27000.50, new_balance: 42000.50, date: "15-02-2025 14:30" },
    { log_id: 4, account_number: 1001000201, action: "ATM_WITHDRAWAL", old_balance: 47000.50, new_balance: 42000.50, date: "20-02-2025 16:45" }
  ]
};

function getNextId(list, key) {
  return list.reduce((m, item) => Math.max(m, Number(item[key]) || 0), 0) + 1;
}

function formatDate(d = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function checkMysql() {
  if (mysqlHealthy !== null) return mysqlHealthy;
  const isVercel = !!process.env.VERCEL;
  const host = process.env.DB_HOST || 'localhost';
  if (isVercel && (host === 'localhost' || host === '127.0.0.1')) {
    mysqlHealthy = false;
    return false;
  }
  try {
    if (!mysqlPool) {
      mysqlPool = mysql.createPool({
        host,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'nexora_bank',
        waitForConnections: true,
        connectionLimit: 5,
        connectTimeout: 2000,
        decimalNumbers: true,
        dateStrings: true
      });
    }
    const [rows] = await mysqlPool.query('SELECT 1 as val');
    mysqlHealthy = Array.isArray(rows);
    return mysqlHealthy;
  } catch (e) {
    mysqlHealthy = false;
    return false;
  }
}

async function executeMemory(sql, params = []) {
  const s = sql.trim();

  // SELECT 1
  if (/^SELECT\s+1/i.test(s)) {
    return [[{ '1': 1 }]];
  }

  // Auth: SELECT user by email
  if (/^SELECT.*FROM\s+users\s+WHERE\s+email=\?/i.test(s)) {
    const email = String(params[0] || '').toLowerCase().trim();
    const user = memoryStore.users.find(u => u.email.toLowerCase() === email);
    return user ? [[user]] : [[]];
  }

  // Setup Admin / Insert user with on duplicate key
  if (/^INSERT\s+INTO\s+users.*ON\s+DUPLICATE/i.test(s)) {
    const [name, email, hash] = params;
    const existing = memoryStore.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      existing.full_name = name;
      existing.password_hash = hash;
      existing.role = 'admin';
      existing.is_active = 1;
      return [{ insertId: existing.user_id }];
    }
    const id = getNextId(memoryStore.users, 'user_id');
    memoryStore.users.push({ user_id: id, full_name: name, email: email.toLowerCase(), password_hash: hash, role: 'admin', is_active: 1, created_at: new Date().toISOString() });
    return [{ insertId: id }];
  }

  // Normal Insert User
  if (/^INSERT\s+INTO\s+users/i.test(s)) {
    const [name, email, hash, role] = params;
    if (memoryStore.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      const err = new Error('That email is already registered.');
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }
    const id = getNextId(memoryStore.users, 'user_id');
    memoryStore.users.push({ user_id: id, full_name: name, email: email.toLowerCase(), password_hash: hash, role, is_active: 1, created_at: new Date().toISOString() });
    return [{ insertId: id }];
  }

  // SELECT users
  if (/^SELECT.*FROM\s+users/i.test(s)) {
    const users = memoryStore.users.map(u => ({
      user_id: u.user_id,
      full_name: u.full_name,
      email: u.email,
      role: u.role,
      is_active: u.is_active,
      created_at: u.created_at
    }));
    return [users];
  }

  // UPDATE users active status
  if (/^UPDATE\s+users\s+SET\s+is_active=\?\s+WHERE\s+user_id=\?/i.test(s)) {
    const [active, id] = params;
    const u = memoryStore.users.find(x => String(x.user_id) === String(id));
    if (u) u.is_active = Number(active);
    return [{ affectedRows: u ? 1 : 0 }];
  }

  // SELECT branches
  if (/^SELECT.*FROM\s+branches\s+WHERE\s+branch_id=\?/i.test(s)) {
    const b = memoryStore.branches.find(x => String(x.branch_id) === String(params[0]));
    return b ? [[b]] : [[]];
  }
  if (/^SELECT.*FROM\s+branches/i.test(s)) {
    return [memoryStore.branches];
  }

  // INSERT branch
  if (/^INSERT\s+INTO\s+branches/i.test(s)) {
    const [ifsc, name, city, state] = params;
    if (memoryStore.branches.some(b => b.ifsc_code.toUpperCase() === ifsc.toUpperCase())) {
      const err = new Error('IFSC code already exists.');
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }
    const id = getNextId(memoryStore.branches, 'branch_id');
    const branch = { branch_id: id, ifsc_code: ifsc.toUpperCase(), branch_name: name, city, state };
    memoryStore.branches.push(branch);
    return [{ insertId: id }];
  }

  // SELECT customers
  if (/^SELECT.*FROM\s+customers\s+WHERE\s+customer_id=\?/i.test(s)) {
    const c = memoryStore.customers.find(x => String(x.customer_id) === String(params[0]));
    return c ? [[c]] : [[]];
  }
  if (/^SELECT.*FROM\s+customers/i.test(s)) {
    return [memoryStore.customers];
  }

  // INSERT customer
  if (/^INSERT\s+INTO\s+customers/i.test(s)) {
    const [first, last, pan, phone, email, address] = params;
    if (memoryStore.customers.some(c => c.pan_number.toUpperCase() === pan.toUpperCase() || c.email.toLowerCase() === email.toLowerCase() || c.phone === phone)) {
      const err = new Error('PAN, phone or email already exists.');
      err.code = 'ER_DUP_ENTRY';
      throw err;
    }
    const id = getNextId(memoryStore.customers, 'customer_id');
    const cust = { customer_id: id, first_name: first, last_name: last, pan_number: pan.toUpperCase(), phone, email: email.toLowerCase(), address };
    memoryStore.customers.push(cust);
    return [{ insertId: id }];
  }

  // SELECT accounts
  if (/^SELECT.*FROM\s+accounts\s+WHERE\s+account_number\s+IN/i.test(s)) {
    const ids = params.map(String);
    const matches = memoryStore.accounts.filter(a => ids.includes(String(a.account_number)));
    return [matches];
  }
  if (/^SELECT.*FROM\s+accounts\s+WHERE\s+account_number=\?/i.test(s)) {
    const a = memoryStore.accounts.find(x => String(x.account_number) === String(params[0]));
    return a ? [[a]] : [[]];
  }
  if (/^SELECT.*FROM\s+accounts/i.test(s)) {
    return [memoryStore.accounts];
  }

  // INSERT account
  if (/^INSERT\s+INTO\s+accounts/i.test(s)) {
    const [cust_id, branch_id, type, balance] = params;
    const accNum = 1001000000 + memoryStore.accounts.length + 101;
    const acc = {
      account_number: accNum,
      customer_id: Number(cust_id),
      branch_id: Number(branch_id),
      account_type: type,
      balance: Number(balance),
      status: 'Active',
      opened_at: new Date().toISOString()
    };
    memoryStore.accounts.push(acc);
    return [{ insertId: accNum }];
  }

  // UPDATE account balance
  if (/^UPDATE\s+accounts\s+SET\s+balance=\?\s+WHERE\s+account_number=\?/i.test(s)) {
    const [bal, accNum] = params;
    const acc = memoryStore.accounts.find(a => String(a.account_number) === String(accNum));
    if (acc) acc.balance = Number(bal);
    return [{ affectedRows: acc ? 1 : 0 }];
  }

  // SELECT loans
  if (/^SELECT.*FROM\s+loans\s+WHERE\s+loan_id=\?/i.test(s)) {
    const l = memoryStore.loans.find(x => String(x.loan_id) === String(params[0]));
    return l ? [[l]] : [[]];
  }
  if (/^SELECT.*FROM\s+loans/i.test(s)) {
    return [memoryStore.loans];
  }

  // INSERT loan
  if (/^INSERT\s+INTO\s+loans/i.test(s)) {
    const [cust_id, branch_id, type, amount, rate, tenure] = params;
    const id = getNextId(memoryStore.loans, 'loan_id');
    const loan = {
      loan_id: id,
      customer_id: Number(cust_id),
      branch_id: Number(branch_id),
      loan_type: type,
      principal_amount: Number(amount),
      interest_rate: Number(rate),
      tenure_months: Number(tenure || 36),
      status: 'Under Review',
      sanctioned_at: new Date().toISOString()
    };
    memoryStore.loans.push(loan);
    return [{ insertId: id }];
  }

  // SELECT transactions
  if (/^SELECT.*FROM\s+transactions\s+WHERE\s+transaction_id=\?/i.test(s)) {
    const t = memoryStore.transactions.find(x => String(x.transaction_id) === String(params[0]));
    return t ? [[t]] : [[]];
  }
  if (/^SELECT.*FROM\s+transactions/i.test(s)) {
    return [memoryStore.transactions];
  }

  // INSERT transaction
  if (/^INSERT\s+INTO\s+transactions/i.test(s)) {
    const [from, to, amount, type, status] = params;
    const id = getNextId(memoryStore.transactions, 'transaction_id');
    const txn = {
      transaction_id: id,
      from_account: from ? Number(from) : null,
      to_account: to ? Number(to) : null,
      amount: Number(amount),
      transaction_type: type,
      status: status || 'Success',
      date: formatDate()
    };
    memoryStore.transactions.unshift(txn);
    return [{ insertId: id }];
  }

  // SELECT audit logs
  if (/^SELECT.*FROM\s+audit_logs/i.test(s)) {
    return [memoryStore.auditLogs];
  }

  // INSERT audit log
  if (/^INSERT\s+INTO\s+audit_logs/i.test(s)) {
    const [accNum, action, oldBal, newBal] = params;
    const id = getNextId(memoryStore.auditLogs, 'log_id');
    const log = {
      log_id: id,
      account_number: Number(accNum),
      action,
      old_balance: Number(oldBal),
      new_balance: Number(newBal),
      date: formatDate()
    };
    memoryStore.auditLogs.unshift(log);
    return [{ insertId: id }];
  }

  return [[]];
}

const pool = {
  async query(sql, params) {
    const ok = await checkMysql();
    if (ok) {
      try {
        return await mysqlPool.query(sql, params);
      } catch (err) {
        return executeMemory(sql, params);
      }
    }
    return executeMemory(sql, params);
  },
  async execute(sql, params) {
    const ok = await checkMysql();
    if (ok) {
      try {
        return await mysqlPool.execute(sql, params);
      } catch (err) {
        return executeMemory(sql, params);
      }
    }
    return executeMemory(sql, params);
  },
  async getConnection() {
    const ok = await checkMysql();
    if (ok) {
      try {
        return await mysqlPool.getConnection();
      } catch (e) {
        // Fall back to memory connection
      }
    }
    return {
      async beginTransaction() {},
      async commit() {},
      async rollback() {},
      release() {},
      async query(sql, params) {
        return executeMemory(sql, params);
      },
      async execute(sql, params) {
        return executeMemory(sql, params);
      }
    };
  },
  async end() {
    if (mysqlPool) await mysqlPool.end();
  }
};

export default pool;
