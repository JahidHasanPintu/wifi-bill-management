import { loadEnvConfig } from "@next/env";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db/mongoose";
import { RoleModel } from "../src/lib/models/Role";
import { UserModel } from "../src/lib/models/User";
import { AreaModel } from "../src/lib/models/Area";
import { PackageModel } from "../src/lib/models/Package";
import { CustomerModel } from "../src/lib/models/Customer";
import { BillModel } from "../src/lib/models/Bill";
import { PaymentModel } from "../src/lib/models/Payment";
import { AllocationModel } from "../src/lib/models/PaymentAllocation";
import { SettingModel } from "../src/lib/models/Setting";
import { AuditLogModel } from "../src/lib/models/AuditLog";
import { ROLE_DEFINITIONS } from "../src/lib/permissions";
import { currentPeriod, periodMonthsBack } from "../src/lib/utils/format";

loadEnvConfig(process.cwd());

const NAMES = [
  "Sabbir Ahmed", "Nusrat Jahan", "Tanvir Hasan", "Farzana Akter", "Mahmud Karim",
  "Rafiq Khan", "Abdullah Rahman", "Sadia Islam", "Mehedi Hasan", "Tasnim Akter",
  "Kamrul Islam", "Sharmin Sultana", "Rakibul Hasan", "Nusrat Jahan Riya", "Imran Hossain",
  "Fahim Shahriar", "Sumaiya Akter", "Jahidul Islam", "Nayeem Ahmed", "Mst. Hasina Begum",
  "Arifur Rahman", "Sabrina Sultana", "Shafiqul Islam", "Tanjila Khatun", "Mohammad Ali",
  "Rashedul Islam", "Jannatul Ferdous", "Sujon Mia", "Mizanur Rahman", "Farhana Akter",
  "Ashraful Haque", "Rumana Ahmed", "Irfan Hossain", "Sharif Uddin", "Mim Chowdhury",
  "Habibur Rahman", "Rina Akter", "Touhid Ahmed", "Sakib Al Hasan", "Nadia Islam",
  "Zahidul Haque", "Moumita Roy", "Shakil Ahmed", "Ayesha Siddika", "Rony Mia",
  "Nahidul Islam", "Puja Das", "Kazi Shahadat", "Sanjida Islam", "Sohag Hossain",
  "Rezaul Karim", "Mariyam Akter", "Faisal Ahmed", "Tahmina Khatun", "Ashikuzzaman",
  "Lamisa Rahman", "Delwar Hossain", "Shabnam Akter", "Mamunur Rashid", "Joya Paul",
  "Raihan Uddin", "Sultana Razia", "Omar Faruk", "Tasnim Jahan", "Babul Mia",
  "Shahinur Rahman", "Navila Islam", "Emon Hossain", "Rahat Ahmed", "Sumiya Akter",
  "Kamruzzaman", "Priya Das", "Arhan Kabir", "Mejbaul Haque", "Anika Tabassum",
];

const AREAS = [
  { name: "Mirpur", nameBn: "মিরপুর", code: "MIR" },
  { name: "Uttara", nameBn: "উত্তরা", code: "UTT" },
  { name: "Mohammadpur", nameBn: "মোহাম্মদপুর", code: "MOH" },
  { name: "Banani", nameBn: "বনানী", code: "BAN" },
  { name: "Dhanmondi", nameBn: "ধানমন্ডি", code: "DHN" },
  { name: "Badda", nameBn: "বাড্ডা", code: "BAD" },
  { name: "Gulshan", nameBn: "গুলশান", code: "GUL" },
  { name: "Bashundhara", nameBn: "বাশুন্ধরা", code: "BSH" },
];

const PACKAGES = [
  { name: "Starter 15", speedLabel: "15 Mbps", monthlyPrice: 600 },
  { name: "Standard 20", speedLabel: "20 Mbps", monthlyPrice: 800 },
  { name: "Plus 25", speedLabel: "25 Mbps", monthlyPrice: 900 },
  { name: "Pro 30", speedLabel: "30 Mbps", monthlyPrice: 1000 },
  { name: "Ultra 50", speedLabel: "50 Mbps", monthlyPrice: 1500 },
];

const ROADS = [
  "House 12, Road 4", "House 28, Road 7", "Flat 3B, Block C", "House 7, Lane 2",
  "Apartment 5A, Road 11", "House 19, Road 9", "Plot 44, Sector 7", "House 3, Road 1",
];

function makePhone(i: number): string {
  const prefixes = ["017", "018", "019", "016", "015"];
  const prefix = prefixes[i % prefixes.length];
  const rest = String(10000000 + ((i * 7919 + 1234567) % 89999999)).slice(0, 8);
  return `${prefix}${rest}`;
}

function intl(phone: string): string {
  return "88" + phone;
}

async function main() {
  await connectDB();
  const reset = process.argv.includes("--reset");
  if (reset) {
    await Promise.all([
      RoleModel.deleteMany({}), UserModel.deleteMany({}), AreaModel.deleteMany({}),
      PackageModel.deleteMany({}), CustomerModel.deleteMany({}), BillModel.deleteMany({}),
      PaymentModel.deleteMany({}), AllocationModel.deleteMany({}), SettingModel.deleteMany({}),
      AuditLogModel.deleteMany({}),
    ]);
    console.log("Reset existing collections.");
  }

  const rolesMap = new Map<string, mongoose.Types.ObjectId>();
  for (const def of ROLE_DEFINITIONS) {
    const role = await RoleModel.findOneAndUpdate(
      { slug: def.slug },
      {
        $set: {
          name: def.name,
          nameBn: def.nameBn,
          description: def.description,
          permissions: def.permissions,
          isSystemRole: true,
        },
      },
      { upsert: true, new: true }
    );
    rolesMap.set(def.slug, role._id);
  }

  const adminHash = await bcrypt.hash("Admin@1234", 10);
  const admin = await UserModel.findOneAndUpdate(
    { email: "admin@netbill.local" },
    {
      $set: {
        name: "Admin Rahman",
        email: "admin@netbill.local",
        phone: "01712345678",
        passwordHash: adminHash,
        roleIds: [rolesMap.get("super_admin")!],
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  const collectorHash = await bcrypt.hash("Collector@1234", 10);
  await UserModel.findOneAndUpdate(
    { email: "karim@netbill.local" },
    {
      $set: {
        name: "Collector Karim",
        email: "karim@netbill.local",
        phone: "01711111111",
        passwordHash: collectorHash,
        roleIds: [rolesMap.get("collector")!],
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );
  await UserModel.findOneAndUpdate(
    { email: "sumon@netbill.local" },
    {
      $set: {
        name: "Collector Sumon",
        email: "sumon@netbill.local",
        phone: "01822222222",
        passwordHash: collectorHash,
        roleIds: [rolesMap.get("collector")!],
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );
  const collectors = await UserModel.find({ email: { $in: ["karim@netbill.local", "sumon@netbill.local"] } }).lean();

  const areaDocs = await Promise.all(
    AREAS.map((a) => AreaModel.findOneAndUpdate({ code: a.code }, { $set: a }, { upsert: true, new: true }))
  );
  const packageDocs = await Promise.all(
    PACKAGES.map((p) => PackageModel.findOneAndUpdate({ name: p.name }, { $set: p }, { upsert: true, new: true }))
  );

  await SettingModel.findOneAndUpdate(
    { key: "general" },
    {
      $set: {
        value: {
          businessName: "NetBill ISP",
          businessPhone: "01712-345678",
          businessAddress: "Mirpur 10, Dhaka, Bangladesh",
          graceDays: 5,
          receiptPrefix: "RCP",
          templates: {
            bn: "আসসালামু আলাইকুম {name}, আপনার {amount} টাকার WiFi বিল বাকি আছে। অনুগ্রহ করে যোগাযোগ করুন।",
            en: "Assalamu Alaikum {name}, your WiFi bill of {amount} BDT is due. Please contact us if you have already paid.",
          },
        },
      },
    },
    { upsert: true, new: true }
  );

  const customerCount = await CustomerModel.countDocuments();
  if (customerCount > 0 && !reset) {
    console.log(`Seed skipped: ${customerCount} customers already exist. Use --reset to recreate demo data.`);
    await mongoose.disconnect();
    return;
  }

  const now = new Date();
  const periods = periodMonthsBack(6, now);
  const customerDocs = NAMES.map((name, i) => {
    const pkg = packageDocs[i % packageDocs.length];
    const area = areaDocs[i % areaDocs.length];
    const phone = i === 0 ? "01712345678" : i === 1 ? "01812345678" : i === 2 ? "01912345678" : i === 3 ? "01612345678" : makePhone(i);
    const wifiId = ["NB-1024", "NB-1088", "NB-1102", "NB-1139"][i] || `NB-${1200 + i}`;
    const status =
      i >= 4 && i % 19 === 0 ? "suspended" : i >= 4 && i % 23 === 0 ? "pending" : "active";
    return {
      wifiId,
      name,
      phone,
      phoneIntl: intl(phone),
      alternatePhone: "",
      address: `${ROADS[i % ROADS.length]}, ${area.name}, Dhaka`,
      areaId: area._id,
      packageId: pkg._id,
      monthlyCharge: pkg.monthlyPrice,
      connectionDate: new Date(now.getFullYear() - 1, (now.getMonth() - (i % 10) + 12) % 12, 1 + (i % 25)),
      dueDay: 10,
      status,
      assignedCollectorId: collectors[i % collectors.length]?._id || null,
      followUpStatus: "none",
      notes: "",
      createdBy: admin._id,
      updatedBy: admin._id,
    };
  });

  const customers = await CustomerModel.insertMany(customerDocs);
  console.log(`Created ${customers.length} customers.`);

  const billDocs: Record<string, unknown>[] = [];
  for (let pIdx = 0; pIdx < periods.length; pIdx++) {
    const period = periods[pIdx];
    const [y, m] = period.split("-").map(Number);
    const isCurrent = pIdx === periods.length - 1;
    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      if (c.status === "pending" && !isCurrent) continue;
      const dueDate = new Date(y, m - 1, 10);
      const issueDate = new Date(y, m - 1, 1);
      const total = Number(c.monthlyCharge);
      let paid = 0;
      let status: string;
      if (isCurrent) {
        if (i === 0) {
          paid = 0; status = "overdue";
        } else if (i === 2) {
          paid = 0; status = dueDate < now ? "overdue" : "unpaid";
        } else if (i % 7 === 0) {
          paid = 0; status = dueDate < now ? "overdue" : "unpaid";
        } else if (i % 11 === 0) {
          paid = Math.round(total / 2); status = dueDate < now ? "overdue" : "partial";
        } else {
          paid = total; status = "paid";
        }
      } else if (i % 13 === 0) {
        paid = Math.round(total / 2); status = "overdue";
      } else {
        paid = total; status = "paid";
      }
      const balance = Math.max(0, total - paid);
      billDocs.push({
        billKey: `${String(c._id)}_${period}`,
        customerId: c._id,
        wifiIdSnapshot: c.wifiId,
        customerNameSnapshot: c.name,
        period,
        issueDate,
        dueDate,
        baseAmount: total,
        discountAmount: 0,
        lateFee: 0,
        adjustmentAmount: 0,
        totalAmount: total,
        paidAmount: paid,
        balance,
        status,
        createdBy: admin._id,
      });
    }
  }

  await BillModel.insertMany(billDocs, { ordered: false });
  console.log(`Created ${billDocs.length} bills.`);

  const bills = await BillModel.find().sort({ dueDate: 1 }).lean();
  const paymentDocs: Record<string, unknown>[] = [];
  const allocationDocs: Record<string, unknown>[] = [];
  const methods = ["cash", "bkash", "nagad", "rocket", "bank", "cash", "bkash", "cash"];

  let seq = 1;
  for (const bill of bills) {
    if (bill.paidAmount <= 0) continue;
    const paidAt = new Date(bill.dueDate.getTime() - (2 + (seq % 6)) * 86400000);
    if (paidAt > now) paidAt.setTime(now.getTime() - (seq % 5) * 3600000);
    const ym = `${paidAt.getFullYear()}${String(paidAt.getMonth() + 1).padStart(2, "0")}`;
    const receiptNo = `RCP-${ym}-${String(seq++).padStart(4, "0")}`;
    const payment = {
      receiptNo,
      customerId: bill.customerId,
      wifiIdSnapshot: bill.wifiIdSnapshot,
      customerNameSnapshot: bill.customerNameSnapshot,
      amount: bill.paidAmount,
      method: methods[seq % methods.length],
      reference: "",
      paidAt,
      receivedBy: collectors[seq % collectors.length]?._id || admin._id,
      note: "",
      status: "posted",
    };
    paymentDocs.push(payment);
    allocationDocs.push({
      paymentId: null,
      billId: bill._id,
      customerId: bill.customerId,
      amount: bill.paidAmount,
    });
  }

  const insertedPayments = await PaymentModel.insertMany(paymentDocs);
  allocationDocs.forEach((a, idx) => {
    a.paymentId = insertedPayments[idx]._id;
  });
  await AllocationModel.insertMany(allocationDocs);
  console.log(`Created ${insertedPayments.length} payments and allocations.`);

  await AuditLogModel.create({
    actorUserId: admin._id,
    action: "system.seed",
    entityType: "System",
    entityId: "seed",
    meta: { customers: customers.length, bills: billDocs.length, payments: insertedPayments.length },
  });

  console.log("Seed complete. Default login: admin@netbill.local / Admin@1234");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
