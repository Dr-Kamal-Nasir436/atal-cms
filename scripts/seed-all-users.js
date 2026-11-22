/**
 * Seed/upsert one approved user per system role for Atal Clinic.
 * Usage: node scripts/seed-all-users.js
 * Requires: MONGODB_URI in .env.local
 */
require("dotenv").config({ path: ".env.local" });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const USERS = [
  { role: "admin",          name: "System Administrator", email: "admin@atalclinic.com",          phone: "+93700000001", department: "Administration", designation: "Administrator",    employeeId: "ADM0001", password: "Atal@Admin1" },
  { role: "admin",          name: "Clinic Admin",         email: "admin@atal.com",                  phone: "+93700000100", department: "Administration", designation: "Clinic Administrator", employeeId: "ADM0100", password: "Admin@123" },
  { role: "staff",          name: "Staff User",           email: "staff@atalclinic.com",          phone: "+93700000002", department: "Administration", designation: "Clerk",            employeeId: "STF0001", password: "Atal@Staff1" },
  { role: "doctor",         name: "Doctor User",          email: "doctor@atalclinic.com",         phone: "+93700000003", department: "OPD",            designation: "Senior Doctor",    employeeId: "DOC0001", password: "Atal@Doctor1", specialization: "General Medicine" },
  { role: "nurse",          name: "Nurse User",           email: "nurse@atalclinic.com",          phone: "+93700000004", department: "General Ward",   designation: "Staff Nurse",      employeeId: "NUR0001", password: "Atal@Nurse1" },
  { role: "receptionist",   name: "Receptionist User",    email: "receptionist@atalclinic.com",   phone: "+93700000005", department: "Administration", designation: "Receptionist",     employeeId: "REC0001", password: "Atal@Reception1" },
  { role: "pharmacist",     name: "Pharmacist User",      email: "pharmacist@atalclinic.com",     phone: "+93700000006", department: "Pharmacy",       designation: "Pharmacist",       employeeId: "PHA0001", password: "Atal@Pharma1" },
  { role: "pharmacy_head",  name: "Pharmacy Head User",   email: "pharmacy.head@atalclinic.com",  phone: "+93700000007", department: "Pharmacy",       designation: "Pharmacy Head",    employeeId: "PHH0001", password: "Atal@PharmaHead1" },
  { role: "lab_technician", name: "Lab Technician User",  email: "lab@atalclinic.com",            phone: "+93700000008", department: "Laboratory",     designation: "Lab Technician",   employeeId: "LAB0001", password: "Atal@Lab1" },
  { role: "radiologist",    name: "Radiologist User",     email: "radiology@atalclinic.com",      phone: "+93700000009", department: "Radiology",      designation: "Radiologist",      employeeId: "RAD0001", password: "Atal@Radio1" },
  { role: "admission",      name: "Admission User",       email: "admission@atalclinic.com",      phone: "+93700000010", department: "Administration", designation: "Clerk",            employeeId: "ADMIS001", password: "Atal@Admit1" },
  { role: "finance_manager",name: "Finance Manager User", email: "finance@atalclinic.com",        phone: "+93700000011", department: "Administration", designation: "Accountant",       employeeId: "FIN0001", password: "Atal@Finance1" },
];

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true },
    phone: { type: String, required: true, trim: true },
    approved: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
    employeeId: { type: String },
    department: { type: String },
    designation: { type: String },
    specialization: { type: String },
    gender: { type: String },
    permissions: [{ type: String }],
    refreshTokens: [{ type: String }],
    markedOnlyAccess: { type: Boolean, default: false },
    joiningDate: { type: Date },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI not set. Add it to .env.local");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.log("Connected to database\n");

  const results = [];
  for (const u of USERS) {
    const hashed = await bcrypt.hash(u.password, 10);
    const update = {
      name: u.name,
      email: u.email.toLowerCase(),
      password: hashed,
      phone: u.phone,
      role: u.role,
      department: u.department,
      designation: u.designation,
      employeeId: u.employeeId,
      specialization: u.specialization,
      approved: true,
      active: true,
      joiningDate: new Date(),
    };
    const doc = await User.findOneAndUpdate(
      { email: u.email.toLowerCase() },
      { $set: update },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    results.push({ role: u.role, email: u.email, name: u.name, id: String(doc._id) });
    console.log(`OK  ${u.role.padEnd(15)} ${u.email}`);
  }

  console.log("\n--- Atal Clinic Users ---");
  console.log("Role             | Name                   | Email                          | ID");
  console.log("-----------------|------------------------|--------------------------------|------------------");
  for (const r of results) {
    console.log(`${r.role.padEnd(16)} | ${r.name.padEnd(22)} | ${r.email.padEnd(30)} | ${r.id}`);
  }
  console.log("-------------------------------------\n");
  console.log("Passwords are set per the USERS array in this script.");
  console.log("Change all passwords after first login in production.\n");

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch(async (e) => {
  console.error("Error:", e.message);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
