// scripts/seed-real-medicines.js
// Imports the real medicine catalog data into zafaran-clinic DB
// Usage: node scripts/seed-real-medicines.js [--clean]
const mongoose = require("mongoose");

const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/zafaran-clinic";
const CLEAN = process.argv.includes("--clean");

const now = new Date();
const oid = (s) => new mongoose.Types.ObjectId(s);

// The medicine data from user
const rawMedicines = [
  { name: "Mever", supplier: "baxil pharma", form: "tab", dosage: "135", stock: "16 / 16 units", expiry_date: "Jan 1, 2029", price: 70.00, cost: 52.00, status: "In Stock" },
  { name: "Snomol", supplier: "snow pharma", form: "tab", dosage: "extra", stock: "9 / 9 units", expiry_date: "Jan 1, 2029", price: 20.00, cost: 10.00, status: "In Stock" },
  { name: "Tylol", supplier: "Gharzai", form: "tab", dosage: "500", stock: "17 / 17 units", expiry_date: "Jan 1, 2029", price: 30.00, cost: 18.00, status: "In Stock" },
  { name: "Snomol", supplier: "snow pharma", form: "tab", dosage: "500", stock: "34 / 34 units", expiry_date: "Aug 1, 2029", price: 30.00, cost: 13.00, status: "In Stock" },
  { name: "Zepamol forte", supplier: "Gharzai", form: "tab", dosage: "500", stock: "22 / 22 units", expiry_date: "May 1, 2029", price: 40.00, cost: 20.00, status: "In Stock" },
  { name: "ACEP", supplier: "farmarz", form: "tab", dosage: "Extra", stock: "42 / 42 units", expiry_date: "Sep 1, 2029", price: 40.00, cost: 20.00, status: "In Stock" },
  { name: "Snoprox", supplier: "snow pharma", form: "tab", dosage: "500", stock: "6 / 6 units", expiry_date: "Jul 1, 2029", price: 60.00, cost: 38.00, status: "In Stock" },
  { name: "Becobion", supplier: "Gharzai", form: "inj", dosage: "b1,b6,b12", stock: "17 / 17 units", expiry_date: "Mar 1, 2028", price: 20.00, cost: 9.00, status: "In Stock" },
  { name: "Aecker-SP", supplier: "Gharzai", form: "tab", dosage: "10/375", stock: "27 / 27 units", expiry_date: "Mar 1, 2027", price: 60.00, cost: 40.00, status: "In Stock" },
  { name: "zem pro", supplier: "Zafaran pharma", form: "sachet", dosage: "10/40", stock: "10 / 10 units", expiry_date: "Apr 1, 2028", price: 100.00, cost: 70.00, status: "In Stock" },
  { name: "Shifamole", supplier: "Gharzai", form: "infusion", dosage: "100", stock: "12 / 12 units", expiry_date: "Sep 1, 2029", price: 60.00, cost: 46.00, status: "In Stock" },
  { name: "Shifamizole", supplier: "Gharzai", form: "infusion", dosage: "5mg/ml", stock: "8 / 8 units", expiry_date: "Sep 1, 2029", price: 60.00, cost: 48.00, status: "In Stock" },
  { name: "Zone-tamol", supplier: "Gharzai", form: "infusion", dosage: "1000mg", stock: "4 / 4 units", expiry_date: "Jul 1, 2029", price: 60.00, cost: 40.00, status: "In Stock" },
  { name: "Vitamin", supplier: "Gharzai", form: "tab", dosage: "B6", stock: "5 / 5 units", expiry_date: "Jan 1, 2029", price: 10.00, cost: 6.00, status: "In Stock" },
  { name: "IMB 3", supplier: "Gharzai", form: "cap", dosage: "205/135", stock: "5 / 5 units", expiry_date: "Jan 1, 2029", price: 160.00, cost: 115.00, status: "In Stock" },
  { name: "Salbo", supplier: "Gharzai", form: "Inhelar", dosage: "1", stock: "3 / 3 units", expiry_date: "Jul 1, 2029", price: 132.00, cost: 102.00, status: "In Stock" },
  { name: "neurobion", supplier: "Gharzai", form: "Tab", dosage: "b1,b6,b12", stock: "30 / 30 units", expiry_date: "Dec 1, 2027", price: 60.00, cost: 39.00, status: "In Stock" },
  { name: "Laxoberon", supplier: "Gharzai", form: "syrup", dosage: "0", stock: "2 / 2 units", expiry_date: "Aug 1, 2028", price: 110.00, cost: 78.00, status: "In Stock" },
  { name: "Cranberry", supplier: "gharzai naseri", form: "powder", dosage: "e", stock: "4 / 3 units", expiry_date: "Oct 1, 2027", price: 100.00, cost: 76.00, status: "In Stock" },
  { name: "benasol", supplier: "gharzai naseri", form: "drop", dosage: "N", stock: "10 / 10 units", expiry_date: "Jan 4, 2028", price: 40.00, cost: 24.00, status: "In Stock" },
  { name: "Zolbat", supplier: "haybat", form: "sus", dosage: "200", stock: "5 / 5 units", expiry_date: "Jun 1, 2029", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "mobiclav", supplier: "Gharzai", form: "syp", dosage: "250", stock: "4 / 4 units", expiry_date: "Sep 2, 2027", price: 80.00, cost: 57.00, status: "In Stock" },
  { name: "balclav", supplier: "Gharzai", form: "syp", dosage: "156", stock: "3 / 3 units", expiry_date: "Oct 1, 2028", price: 70.00, cost: 44.00, status: "In Stock" },
  { name: "Hybaskin", supplier: "Gharzai naseri", form: "Cream", dosage: "?", stock: "3 / 3 units", expiry_date: "Jul 16, 2027", price: 60.00, cost: 45.00, status: "In Stock" },
  { name: "Betacortid N", supplier: "Avison pharma", form: "Pom", dosage: "?", stock: "5 / 5 units", expiry_date: "Jun 16, 2028", price: 35.00, cost: 22.00, status: "In Stock" },
  { name: "Hosavir", supplier: "Bam", form: "Pom", dosage: "??", stock: "5 / 5 units", expiry_date: "Dec 16, 2026", price: 50.00, cost: 40.00, status: "Expiring Soon" },
  { name: "Folic Acid", supplier: "Gharzai", form: "tab", dosage: "5", stock: "30 / 30 units", expiry_date: "Jan 1, 2031", price: 15.00, cost: 9.00, status: "In Stock" },
  { name: "VitaCid-D", supplier: "nosher pharma", form: "cap", dosage: "epa,dha", stock: "4 / 4 units", expiry_date: "May 1, 2028", price: 190.00, cost: 156.00, status: "In Stock" },
  { name: "Vitamin C", supplier: "Gharzai", form: "Tab", dosage: "250", stock: "15 / 15 units", expiry_date: "Jan 1, 2030", price: 20.00, cost: 10.00, status: "In Stock" },
  { name: "Ciprofloxacin 500", supplier: "Fawad", form: "tab", dosage: "500mg", stock: "12 / 12 units", expiry_date: "Aug 8, 2028", price: 60.00, cost: 45.00, status: "In Stock" },
  { name: "Clinacap-300", supplier: "Gharzai", form: "cap", dosage: "300mg", stock: "3 / 3 units", expiry_date: "Sep 9, 2028", price: 160.00, cost: 130.00, status: "In Stock" },
  { name: "Paxime Plus", supplier: "pacific", form: "tab", dosage: "200mg", stock: "4 / 4 units", expiry_date: "Jan 1, 2028", price: 200.00, cost: 180.00, status: "In Stock" },
  { name: "Cefzime", supplier: "Gharzai", form: "Tab", dosage: "400mg", stock: "2 / 2 units", expiry_date: "May 5, 2027", price: 90.00, cost: 77.00, status: "In Stock" },
  { name: "Cefix200", supplier: "cipla", form: "Tab", dosage: "200mg", stock: "4 / 4 units", expiry_date: "Jan 1, 2027", price: 130.00, cost: 100.00, status: "In Stock" },
  { name: "Cranberry", supplier: "gharzai naseri", form: "powder", dosage: "e", stock: "4 / 3 units", expiry_date: "Oct 1, 2027", price: 100.00, cost: 76.00, status: "In Stock" },
  { name: "Azithromycin", supplier: "gharzai naseri", form: "tab", dosage: "500", stock: "10 / 10 units", expiry_date: "Jan 1, 2028", price: 110.00, cost: 93.00, status: "In Stock" },
  { name: "mobiclav", supplier: "Gharzai", form: "syp", dosage: "250", stock: "4 / 4 units", expiry_date: "Sep 2, 2027", price: 80.00, cost: 57.00, status: "In Stock" },
  { name: "Multivitamin D#3", supplier: "Gharzai", form: "tab", dosage: "1", stock: "10 / 10 units", expiry_date: "Jan 1, 2028", price: 40.00, cost: 25.00, status: "In Stock" },
  { name: "Levofen-500", supplier: "Fawad", form: "Tab", dosage: "500mg", stock: "6 / 6 units", expiry_date: "Jan 1, 2029", price: 70.00, cost: 45.00, status: "In Stock" },
  { name: "Ciprofloxacin 500", supplier: "Fawad", form: "tab", dosage: "500mg", stock: "12 / 12 units", expiry_date: "Aug 8, 2028", price: 60.00, cost: 45.00, status: "In Stock" },
  { name: "Ondasetron", supplier: "Gharzai", form: "tab", dosage: "8", stock: "5 / 5 units", expiry_date: "Mar 1, 2028", price: 40.00, cost: 23.00, status: "In Stock" },
  { name: "Metodine", supplier: "Gharzai", form: "Tab", dosage: "500/100", stock: "12 / 12 units", expiry_date: "Oct 1, 2027", price: 70.00, cost: 44.80, status: "In Stock" },
  { name: "Daiper", supplier: "Gharzai", form: "pampers", dosage: "L", stock: "10 / 10 units", expiry_date: "Jan 1, 2028", price: 40.00, cost: 24.00, status: "In Stock" },
  { name: "TotaleX", supplier: "Fawad", form: "syrup", dosage: "c+9", stock: "8 / 10 units", expiry_date: "Jul 1, 2028", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "kipmentin", supplier: "khalid irshad", form: "syp", dosage: "312", stock: "6 / 6 units", expiry_date: "Jun 1, 2028", price: 75.00, cost: 55.00, status: "In Stock" },
  { name: "Dykay L", supplier: "Fawad", form: "Gel", dosage: "Forte", stock: "9 / 9 units", expiry_date: "Dec 16, 2028", price: 45.00, cost: 33.00, status: "In Stock" },
  { name: "Agink", supplier: "Fawad", form: "syrup", dosage: "plus", stock: "10 / 10 units", expiry_date: "Jul 1, 2028", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Neuro One", supplier: "Fawad", form: "Syrup", dosage: "li", stock: "6 / 6 units", expiry_date: "Apr 1, 2029", price: 140.00, cost: 112.00, status: "In Stock" },
  { name: "Neuro One", supplier: "Fawad", form: "Syrup", dosage: "plus", stock: "3 / 3 units", expiry_date: "Oct 2, 2027", price: 160.00, cost: 128.00, status: "In Stock" },
  { name: "Tigervit", supplier: "Gharzai", form: "cap", dosage: "19", stock: "2 / 2 units", expiry_date: "Dec 1, 2026", price: 120.00, cost: 88.00, status: "Expiring Soon" },
  { name: "Letrozole", supplier: "Gharzai", form: "tab", dosage: "2.5mg", stock: "2 / 2 units", expiry_date: "Mar 1, 2029", price: 130.00, cost: 130.00, status: "In Stock" },
  { name: "ferol-Vit", supplier: "Gharzai", form: "cap", dosage: "100", stock: "9 / 18 units", expiry_date: "Sep 1, 2028", price: 35.00, cost: 27.00, status: "In Stock" },
  { name: "Apoflox-OZ", supplier: "Gharzai", form: "Tab", dosage: "200/500", stock: "1 / 1 units", expiry_date: "Mar 3, 2027", price: 130.00, cost: 100.00, status: "In Stock" },
  { name: "Lizox", supplier: "Zafaran pharma", form: "tab", dosage: "600mg", stock: "22 / 22 units", expiry_date: "Jan 1, 2028", price: 250.00, cost: 200.00, status: "In Stock" },
  { name: "morning", supplier: "Gharzai", form: "tab", dosage: "10", stock: "9 / 9 units", expiry_date: "Jan 1, 2028", price: 30.00, cost: 19.00, status: "In Stock" },
  { name: "Snoglip", supplier: "Gharzai", form: "tab", dosage: "50/1000", stock: "10 / 10 units", expiry_date: "Jan 1, 2029", price: 101.00, cost: 78.00, status: "In Stock" },
  { name: "Ringer", supplier: "Gharzai", form: "infusion", dosage: "1000ml", stock: "5 / 5 units", expiry_date: "Jul 1, 2029", price: 60.00, cost: 36.00, status: "In Stock" },
  { name: "Nevakson", supplier: "Gharzai", form: "vial", dosage: "1GR", stock: "20 / 20 units", expiry_date: "Dec 1, 2027", price: 100.00, cost: 72.00, status: "In Stock" },
  { name: "Opomox", supplier: "Gharzai", form: "drop", dosage: "100", stock: "10 / 10 units", expiry_date: "May 1, 2027", price: 110.00, cost: 84.00, status: "In Stock" },
  { name: "Eryth", supplier: "Gharzai naseri", form: "Gel", dosage: "2g", stock: "10 / 10 units", expiry_date: "Feb 16, 2028", price: 35.00, cost: 22.00, status: "In Stock" },
  { name: "snomilk", supplier: "snow pharma", form: "Syp", dosage: "0", stock: "8 / 8 units", expiry_date: "Jun 1, 2027", price: 48.00, cost: 32.00, status: "In Stock" },
  { name: "Clindacell", supplier: "Gharzai naseri", form: "Gel", dosage: "1%", stock: "2 / 2 units", expiry_date: "Oct 16, 2027", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Snomol DS", supplier: "snow pharma", form: "syrup", dosage: "250", stock: "10 / 10 units", expiry_date: "Aug 1, 2028", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "Skinbact", supplier: "Zamen pharma", form: "Cream", dosage: "22", stock: "3 / 3 units", expiry_date: "Sep 16, 2027", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Ichtyol", supplier: "Gharzai naseri", form: "Pom", dosage: "20%", stock: "1 / 1 units", expiry_date: "Aug 16, 2027", price: 60.00, cost: 45.00, status: "In Stock" },
  { name: "Etoclovir", supplier: "Etook pharma", form: "Pom", dosage: "5%", stock: "8 / 8 units", expiry_date: "Sep 16, 2027", price: 50.00, cost: 45.00, status: "In Stock" },
  { name: "colimax", supplier: "Gharzai", form: "drop", dosage: "ds", stock: "2 / 2 units", expiry_date: "Jan 1, 2028", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Ondamet", supplier: "breston pharma", form: "Drop", dosage: "30", stock: "7 / 7 units", expiry_date: "May 5, 2028", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Vital-L", supplier: "Gharzai", form: "Drop", dosage: "30", stock: "4 / 4 units", expiry_date: "Jun 6, 2027", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Velotyl", supplier: "Gharzai", form: "Drop", dosage: "100", stock: "2 / 2 units", expiry_date: "Sep 9, 2027", price: 30.00, cost: 18.00, status: "In Stock" },
  { name: "Sodium Chloride", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "11 / 11 units", expiry_date: "Dec 12, 2027", price: 10.00, cost: 8.00, status: "In Stock" },
  { name: "Cipromac-D", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "24 / 24 units", expiry_date: "Dec 12, 2028", price: 50.00, cost: 25.00, status: "In Stock" },
  { name: "D-Chlorex", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "23 / 23 units", expiry_date: "Sep 2, 2029", price: 50.00, cost: 25.00, status: "In Stock" },
  { name: "Precord", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "6 / 6 units", expiry_date: "Aug 16, 2027", price: 60.00, cost: 34.00, status: "In Stock" },
  { name: "Timolol", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "3 / 3 units", expiry_date: "Feb 2, 2028", price: 40.00, cost: 30.00, status: "In Stock" },
  { name: "Beenasol", supplier: "Gharzai", form: "pom", dosage: "0,5", stock: "5 / 5 units", expiry_date: "Feb 16, 2029", price: 30.00, cost: 24.00, status: "In Stock" },
  { name: "Tearlose", supplier: "Gharzai", form: "Drop", dosage: "0,3%", stock: "9 / 9 units", expiry_date: "Jan 16, 2029", price: 60.00, cost: 45.00, status: "In Stock" },
  { name: "Cefirag 100", supplier: "Gharzai naseri", form: "Syrup", dosage: "100mg", stock: "4 / 4 units", expiry_date: "Jan 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "FluCold", supplier: "Gharzai naseri", form: "Syrup", dosage: "100Ml", stock: "5 / 5 units", expiry_date: "Nov 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Kiidiac", supplier: "Gharzai naseri", form: "Syrup", dosage: "100ml", stock: "5 / 5 units", expiry_date: "Nov 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Azirin", supplier: "Gharzai naseri", form: "Syrup", dosage: "200mg", stock: "6 / 6 units", expiry_date: "Jan 16, 2028", price: 90.00, cost: 70.00, status: "In Stock" },
  { name: "Calgip", supplier: "Gharzai naseri", form: "Syrup", dosage: "D3", stock: "3 / 3 units", expiry_date: "Jan 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Harclu", supplier: "Gharzai", form: "Syrup", dosage: "60ml", stock: "5 / 5 units", expiry_date: "Nov 16, 2027", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "Noflular", supplier: "Gharzai naseri", form: "Syrup", dosage: "80", stock: "5 / 5 units", expiry_date: "Dec 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Cylip-P", supplier: "Gharzai naseri", form: "Drop", dosage: "30Ml", stock: "7 / 7 units", expiry_date: "Jan 16, 2029", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Prostatan", supplier: "Gharzai naseri", form: "Drop", dosage: "30ml", stock: "4 / 4 units", expiry_date: "Oct 16, 2029", price: 110.00, cost: 85.00, status: "In Stock" },
  { name: "Nasarin", supplier: "Gharzai naseri", form: "Spray", dosage: "120", stock: "1 / 1 units", expiry_date: "Feb 16, 2027", price: 210.00, cost: 180.00, status: "In Stock" },
  { name: "San Vi Kol", supplier: "Avison pharma", form: "Drop", dosage: "30ml", stock: "6 / 6 units", expiry_date: "Apr 16, 2028", price: 100.00, cost: 80.00, status: "In Stock" },
  { name: "Cetriben", supplier: "Benham", form: "Tablet", dosage: "10Mg", stock: "50 / 50 units", expiry_date: "Apr 24, 2028", price: 11.00, cost: 9.00, status: "In Stock" },
  { name: "Lim 850", supplier: "Benham", form: "Tablet", dosage: "850Mg", stock: "30 / 30 units", expiry_date: "May 24, 2028", price: 30.00, cost: 22.00, status: "In Stock" },
  { name: "Tweet Gold", supplier: "Benham", form: "Syrup", dosage: "200Ml", stock: "3 / 5 units", expiry_date: "May 24, 2028", price: 130.00, cost: 97.00, status: "In Stock" },
  { name: "Benlor 5", supplier: "Benham", form: "Tablet", dosage: "5Mg", stock: "15 / 15 units", expiry_date: "Mar 24, 2028", price: 30.00, cost: 20.00, status: "In Stock" },
  { name: "Lsolol AM 2,5/5", supplier: "Gharzai naseri", form: "Tablet", dosage: "2,5/5", stock: "15 / 15 units", expiry_date: "Jan 24, 2027", price: 50.00, cost: 44.00, status: "In Stock" },
  { name: "Snocobal500", supplier: "Snow pharma", form: "Tablet", dosage: "500Mg", stock: "30 / 30 units", expiry_date: "Apr 24, 2028", price: 45.00, cost: 30.00, status: "In Stock" },
  { name: "Snozole 20", supplier: "Snow pharma", form: "Capsule", dosage: "20Mg", stock: "20 / 20 units", expiry_date: "Feb 24, 2029", price: 30.00, cost: 22.00, status: "In Stock" },
  { name: "Montapp-fex", supplier: "Apotheker", form: "Tablet", dosage: "120/10", stock: "40 / 40 units", expiry_date: "Jan 24, 2028", price: 75.00, cost: 70.00, status: "In Stock" },
  { name: "Apocef-S", supplier: "Apotheker", form: "Vial", dosage: "500/250", stock: "14 / 14 units", expiry_date: "Jul 24, 2027", price: 100.00, cost: 70.00, status: "In Stock" },
  { name: "Aecker SP", supplier: "Apotheker", form: "Tablet", dosage: "325/100/10", stock: "27 / 27 units", expiry_date: "Mar 24, 2027", price: 65.00, cost: 50.00, status: "In Stock" },
  { name: "Gention violet", supplier: "Gharzai naseri", form: "Lotion", dosage: "3%", stock: "20 / 20 units", expiry_date: "Sep 24, 2029", price: 10.00, cost: 8.00, status: "In Stock" },
  { name: "Adult cold", supplier: "Gharzai naseri", form: "Tablet", dosage: "325/5/2", stock: "40 / 40 units", expiry_date: "Jan 24, 2027", price: 10.00, cost: 8.00, status: "In Stock" },
  { name: "Brocuf", supplier: "Gharzai naseri", form: "Syrup", dosage: "120ml", stock: "4 / 6 units", expiry_date: "Nov 24, 2027", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "Ambroter", supplier: "Gharzai naseri", form: "Syrup", dosage: "15/4", stock: "8 / 8 units", expiry_date: "Oct 24, 2028", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "Menthosil", supplier: "Gharzai naseri", form: "Syrup", dosage: "100", stock: "6 / 6 units", expiry_date: "Oct 24, 2028", price: 80.00, cost: 65.00, status: "In Stock" },
  { name: "OMB 3", supplier: "Gharzai naseri", form: "Capsule", dosage: "Omega 3", stock: "10 / 10 units", expiry_date: "Aug 24, 2029", price: 150.00, cost: 125.00, status: "In Stock" },
  { name: "Snomol", supplier: "avison", form: "syrup", dosage: "125", stock: "10 / 10 units", expiry_date: "Aug 1, 2028", price: 45.00, cost: 31.00, status: "In Stock" },
  { name: "vitaton", supplier: "avison", form: "drop", dosage: "s", stock: "9 / 9 units", expiry_date: "Jan 1, 2028", price: 40.00, cost: 25.00, status: "In Stock" },
  { name: "Tamsulosin", supplier: "avison", form: "cap", dosage: "0.4", stock: "3 / 3 units", expiry_date: "May 1, 2028", price: 110.00, cost: 88.00, status: "In Stock" },
  { name: "Rosuris 20", supplier: "Gharzai naseri", form: "Tablet", dosage: "20mg", stock: "5 / 5 units", expiry_date: "Nov 22, 2028", price: 50.00, cost: 30.00, status: "In Stock" },
  { name: "Cardobis2,5", supplier: "Fawad", form: "Tablet", dosage: "2,5mg", stock: "7 / 7 units", expiry_date: "May 22, 2028", price: 40.00, cost: 25.00, status: "In Stock" },
  { name: "Debistal-GM", supplier: "Gharzai naseri", form: "Tablet", dosage: "2mg", stock: "10 / 10 units", expiry_date: "Oct 22, 2028", price: 68.00, cost: 56.00, status: "In Stock" },
  { name: "Kalsum", supplier: "farman vision food", form: "powder", dosage: "220g", stock: "1 / 4 units", expiry_date: "May 1, 2029", price: 100.00, cost: 80.00, status: "In Stock" },
  { name: "Multi Son", supplier: "avison", form: "syp", dosage: "10 cal", stock: "9 / 10 units", expiry_date: "Jul 1, 2028", price: 110.00, cost: 88.00, status: "In Stock" },
  { name: "Fresh Mouth", supplier: "Avison", form: "Mothwash", dosage: "100ml", stock: "7 / 7 units", expiry_date: "Jul 22, 2028", price: 60.00, cost: 50.00, status: "In Stock" },
  { name: "Avi Zinc", supplier: "avison", form: "syp", dosage: "100", stock: "2 / 6 units", expiry_date: "Jun 1, 2028", price: 55.00, cost: 42.00, status: "In Stock" },
  { name: "Salboson", supplier: "Avison", form: "Syrup", dosage: "120ml", stock: "2 / 2 units", expiry_date: "Jun 22, 2028", price: 45.00, cost: 33.00, status: "In Stock" },
  { name: "calvison", supplier: "avison", form: "syp", dosage: "00", stock: "3 / 3 units", expiry_date: "Jul 1, 2028", price: 105.00, cost: 84.00, status: "In Stock" },
  { name: "Zisterine", supplier: "Zamen pharma", form: "Mothwash", dosage: "150ml", stock: "8 / 9 units", expiry_date: "Jul 22, 2027", price: 77.00, cost: 66.00, status: "In Stock" },
  { name: "Multivitamin", supplier: "avison", form: "Syp", dosage: "1", stock: "9 / 9 units", expiry_date: "Jul 1, 2028", price: 55.00, cost: 44.00, status: "In Stock" },
  { name: "Digison", supplier: "Avison pharma", form: "Syrup", dosage: "200ml", stock: "4 / 4 units", expiry_date: "Jun 22, 2028", price: 75.00, cost: 65.00, status: "In Stock" },
  { name: "Bright Nisolone", supplier: "bright pharma", form: "syp", dosage: "5mg", stock: "1 / 1 units", expiry_date: "Nov 1, 2027", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Son gel", supplier: "Avison pharma", form: "Syrup", dosage: "200ml", stock: "6 / 6 units", expiry_date: "May 22, 2028", price: 78.00, cost: 65.00, status: "In Stock" },
  { name: "Avi caine", supplier: "Avison pharma", form: "Syrup", dosage: "120ml", stock: "5 / 5 units", expiry_date: "Aug 22, 2028", price: 50.00, cost: 44.00, status: "In Stock" },
  { name: "Son Gripe", supplier: "avison", form: "Syp", dosage: "1", stock: "4 / 4 units", expiry_date: "May 9, 2027", price: 48.00, cost: 38.40, status: "In Stock" },
  { name: "Syp Magneson", supplier: "Avison Pharma", form: "Syrup", dosage: "240ml", stock: "3 / 3 units", expiry_date: "May 22, 2028", price: 65.00, cost: 55.00, status: "In Stock" },
  { name: "Majezik", supplier: "Sanovel", form: "Tab", dosage: "100mg", stock: "7 / 7 units", expiry_date: "Sep 1, 2028", price: 50.00, cost: 30.00, status: "In Stock" },
  { name: "Joint health", supplier: "Medreich", form: "Tablet", dosage: "5", stock: "36 / 36 units", expiry_date: "Mar 22, 2027", price: 100.00, cost: 80.00, status: "In Stock" },
  { name: "Shilajit", supplier: "Gharzai", form: "syp", dosage: "1malt", stock: "3 / 3 units", expiry_date: "Sep 2, 2027", price: 150.00, cost: 120.00, status: "In Stock" },
  { name: "Folic Acid", supplier: "Gharzai", form: "tab", dosage: "5", stock: "30 / 30 units", expiry_date: "Jan 1, 2031", price: 15.00, cost: 9.00, status: "In Stock" },
  { name: "Letrozole", supplier: "Gharzai", form: "tab", dosage: "2.5mg", stock: "2 / 2 units", expiry_date: "Mar 1, 2029", price: 130.00, cost: 130.00, status: "In Stock" },
  { name: "ferol-Vit", supplier: "Gharzai", form: "cap", dosage: "100", stock: "9 / 18 units", expiry_date: "Sep 1, 2028", price: 35.00, cost: 27.00, status: "In Stock" },
  { name: "Multivitamin D#3", supplier: "Gharzai", form: "tab", dosage: "1", stock: "10 / 10 units", expiry_date: "Jan 1, 2028", price: 40.00, cost: 25.00, status: "In Stock" },
  { name: "Levofen-500", supplier: "Fawad", form: "Tab", dosage: "500mg", stock: "6 / 6 units", expiry_date: "Jan 1, 2029", price: 70.00, cost: 45.00, status: "In Stock" },
  { name: "Ciprofloxacin 500", supplier: "Fawad", form: "tab", dosage: "500mg", stock: "12 / 12 units", expiry_date: "Aug 8, 2028", price: 60.00, cost: 45.00, status: "In Stock" },
  { name: "Clinacap-300", supplier: "Gharzai", form: "cap", dosage: "300mg", stock: "3 / 3 units", expiry_date: "Sep 9, 2028", price: 160.00, cost: 130.00, status: "In Stock" },
  { name: "Paxime Plus", supplier: "pacific", form: "tab", dosage: "200mg", stock: "4 / 4 units", expiry_date: "Jan 1, 2028", price: 200.00, cost: 180.00, status: "In Stock" },
  { name: "Apoflox-OZ", supplier: "Gharzai", form: "Tab", dosage: "200/500", stock: "1 / 1 units", expiry_date: "Mar 3, 2027", price: 130.00, cost: 100.00, status: "In Stock" },
  { name: "Cefix200", supplier: "cipla", form: "Tab", dosage: "200mg", stock: "4 / 4 units", expiry_date: "Jan 1, 2027", price: 130.00, cost: 100.00, status: "In Stock" },
  { name: "Lizox", supplier: "Zafaran pharma", form: "tab", dosage: "600mg", stock: "22 / 22 units", expiry_date: "Jan 1, 2028", price: 250.00, cost: 200.00, status: "In Stock" },
  { name: "Snoglip", supplier: "Gharzai", form: "tab", dosage: "50/1000", stock: "10 / 10 units", expiry_date: "Jan 1, 2029", price: 101.00, cost: 78.00, status: "In Stock" },
  { name: "Laxoberon", supplier: "Gharzai", form: "syrup", dosage: "0", stock: "2 / 2 units", expiry_date: "Aug 1, 2028", price: 110.00, cost: 78.00, status: "In Stock" },
  { name: "benasol", supplier: "gharzai naseri", form: "drop", dosage: "N", stock: "10 / 10 units", expiry_date: "Jan 4, 2028", price: 40.00, cost: 24.00, status: "In Stock" },
  { name: "TotaleX", supplier: "Fawad", form: "syrup", dosage: "c+9", stock: "8 / 10 units", expiry_date: "Jul 1, 2028", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "Vomilop", supplier: "44", form: "Syp", dosage: "4mg/5ml", stock: "5 / 5 units", expiry_date: "Mar 3, 2028", price: 55.00, cost: 44.00, status: "In Stock" },
  { name: "Zolbat", supplier: "haybat", form: "sus", dosage: "200", stock: "5 / 5 units", expiry_date: "Jun 1, 2029", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "mobiclav", supplier: "Gharzai", form: "syp", dosage: "250", stock: "4 / 4 units", expiry_date: "Sep 2, 2027", price: 80.00, cost: 57.00, status: "In Stock" },
  { name: "balclav", supplier: "Gharzai", form: "syp", dosage: "156", stock: "3 / 3 units", expiry_date: "Oct 1, 2028", price: 70.00, cost: 44.00, status: "In Stock" },
  { name: "kipmentin", supplier: "khalid irshad", form: "syp", dosage: "312", stock: "6 / 6 units", expiry_date: "Jun 1, 2028", price: 75.00, cost: 55.00, status: "In Stock" },
  { name: "Dykay L", supplier: "Fawad", form: "Gel", dosage: "Forte", stock: "9 / 9 units", expiry_date: "Dec 16, 2028", price: 45.00, cost: 33.00, status: "In Stock" },
  { name: "snomilk", supplier: "snow pharma", form: "Syp", dosage: "0", stock: "8 / 8 units", expiry_date: "Jun 1, 2027", price: 48.00, cost: 32.00, status: "In Stock" },
  { name: "Clindacell", supplier: "Gharzai naseri", form: "Gel", dosage: "1%", stock: "2 / 2 units", expiry_date: "Oct 16, 2027", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Snomol DS", supplier: "snow pharma", form: "syrup", dosage: "250", stock: "10 / 10 units", expiry_date: "Aug 1, 2028", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "Snomol", supplier: "avison", form: "syrup", dosage: "125", stock: "10 / 10 units", expiry_date: "Aug 1, 2028", price: 45.00, cost: 31.00, status: "In Stock" },
  { name: "Teecold", supplier: "farid", form: "syrup", dosage: "t", stock: "5 / 5 units", expiry_date: "Sep 1, 2028", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Ichtyol", supplier: "Gharzai naseri", form: "Pom", dosage: "20%", stock: "1 / 1 units", expiry_date: "Aug 16, 2027", price: 60.00, cost: 45.00, status: "In Stock" },
  { name: "biocold-DS", supplier: "farid", form: "syrup", dosage: "ds", stock: "5 / 5 units", expiry_date: "Mar 1, 2028", price: 65.00, cost: 48.00, status: "In Stock" },
  { name: "Etoclovir", supplier: "Etook pharma", form: "Pom", dosage: "5%", stock: "8 / 8 units", expiry_date: "Sep 16, 2027", price: 50.00, cost: 45.00, status: "In Stock" },
  { name: "No flular", supplier: "Gharzai", form: "syrup", dosage: "dp", stock: "10 / 10 units", expiry_date: "Dec 1, 2028", price: 75.00, cost: 56.00, status: "In Stock" },
  { name: "colimax", supplier: "Gharzai", form: "drop", dosage: "ds", stock: "2 / 2 units", expiry_date: "Jan 1, 2028", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Vital-L", supplier: "Gharzai", form: "Drop", dosage: "30", stock: "4 / 4 units", expiry_date: "Jun 6, 2027", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Velotyl", supplier: "Gharzai", form: "Drop", dosage: "100", stock: "2 / 2 units", expiry_date: "Sep 9, 2027", price: 30.00, cost: 18.00, status: "In Stock" },
  { name: "Sodium Chloride", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "11 / 11 units", expiry_date: "Dec 12, 2027", price: 10.00, cost: 8.00, status: "In Stock" },
  { name: "D-Chlorex", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "23 / 23 units", expiry_date: "Sep 2, 2029", price: 50.00, cost: 25.00, status: "In Stock" },
  { name: "Timolol", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "3 / 3 units", expiry_date: "Feb 2, 2028", price: 40.00, cost: 30.00, status: "In Stock" },
  { name: "Beenasol", supplier: "Gharzai", form: "pom", dosage: "0,5", stock: "5 / 5 units", expiry_date: "Feb 16, 2029", price: 30.00, cost: 24.00, status: "In Stock" },
  { name: "Tearlose", supplier: "Gharzai", form: "Drop", dosage: "0,3%", stock: "9 / 9 units", expiry_date: "Jan 16, 2029", price: 60.00, cost: 45.00, status: "In Stock" },
  { name: "Reflox D", supplier: "Fawad", form: "Drop", dosage: "10Ml", stock: "10 / 10 units", expiry_date: "Jun 16, 2027", price: 50.00, cost: 25.00, status: "In Stock" },
  { name: "Aladay", supplier: "Fawad", form: "Drop", dosage: "0,1%", stock: "3 / 3 units", expiry_date: "Aug 16, 2028", price: 120.00, cost: 100.00, status: "In Stock" },
  { name: "Harclu", supplier: "Gharzai", form: "Syrup", dosage: "60ml", stock: "5 / 5 units", expiry_date: "Nov 16, 2027", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "Noflular", supplier: "Gharzai naseri", form: "Syrup", dosage: "80", stock: "5 / 5 units", expiry_date: "Dec 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Cylip-P", supplier: "Gharzai naseri", form: "Drop", dosage: "30Ml", stock: "7 / 7 units", expiry_date: "Jan 16, 2029", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "San Vi Kol", supplier: "Avison pharma", form: "Drop", dosage: "30ml", stock: "6 / 6 units", expiry_date: "Apr 16, 2028", price: 100.00, cost: 80.00, status: "In Stock" },
  { name: "Xylene", supplier: "West cast", form: "Spray", dosage: "10Ml", stock: "12 / 12 units", expiry_date: "Jun 16, 2029", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Lim 850", supplier: "Benham", form: "Tablet", dosage: "850Mg", stock: "30 / 30 units", expiry_date: "May 24, 2028", price: 30.00, cost: 22.00, status: "In Stock" },
  { name: "Dexnil30", supplier: "Benham", form: "Capsule", dosage: "30Mg", stock: "10 / 10 units", expiry_date: "Mar 24, 2028", price: 70.00, cost: 56.00, status: "In Stock" },
  { name: "Tweet Gold", supplier: "Benham", form: "Syrup", dosage: "200Ml", stock: "3 / 5 units", expiry_date: "May 24, 2028", price: 130.00, cost: 97.00, status: "In Stock" },
  { name: "Benlor 5", supplier: "Benham", form: "Tablet", dosage: "5Mg", stock: "15 / 15 units", expiry_date: "Mar 24, 2028", price: 30.00, cost: 20.00, status: "In Stock" },
  { name: "Lsolol AM 2,5/5", supplier: "Gharzai naseri", form: "Tablet", dosage: "2,5/5", stock: "15 / 15 units", expiry_date: "Jan 24, 2027", price: 50.00, cost: 44.00, status: "In Stock" },
  { name: "Snocobal500", supplier: "Snow pharma", form: "Tablet", dosage: "500Mg", stock: "30 / 30 units", expiry_date: "Apr 24, 2028", price: 45.00, cost: 30.00, status: "In Stock" },
  { name: "Snozole 20", supplier: "Snow pharma", form: "Capsule", dosage: "20Mg", stock: "20 / 20 units", expiry_date: "Feb 24, 2029", price: 30.00, cost: 22.00, status: "In Stock" },
  { name: "Gention violet", supplier: "Gharzai naseri", form: "Lotion", dosage: "3%", stock: "20 / 20 units", expiry_date: "Sep 24, 2029", price: 10.00, cost: 8.00, status: "In Stock" },
  { name: "Adult cold", supplier: "Gharzai naseri", form: "Tablet", dosage: "325/5/2", stock: "40 / 40 units", expiry_date: "Jan 24, 2027", price: 10.00, cost: 8.00, status: "In Stock" },
  { name: "Menthosil", supplier: "Gharzai naseri", form: "Syrup", dosage: "100", stock: "6 / 6 units", expiry_date: "Oct 24, 2028", price: 80.00, cost: 65.00, status: "In Stock" },
  { name: "Clop75", supplier: "West cost", form: "Tablet", dosage: "75mg", stock: "16 / 16 units", expiry_date: "Jan 22, 2029", price: 70.00, cost: 50.00, status: "In Stock" },
  { name: "Dicflam", supplier: "cherwel", form: "tab", dosage: "50", stock: "2 / 2 units", expiry_date: "Feb 1, 2027", price: 40.00, cost: 20.00, status: "In Stock" },
  { name: "Loreex-Fast", supplier: "snow pharma", form: "tab", dosage: "8mg", stock: "2 / 3 units", expiry_date: "Nov 1, 2027", price: 60.00, cost: 48.00, status: "In Stock" },
  { name: "Captopril50", supplier: "Gharzai naseri", form: "Tablet", dosage: "50Mg", stock: "22 / 22 units", expiry_date: "Dec 22, 2027", price: 20.00, cost: 15.00, status: "In Stock" },
  { name: "Captopril25", supplier: "Gharzai naseri", form: "Tablet", dosage: "25Mg", stock: "21 / 21 units", expiry_date: "May 22, 2028", price: 15.00, cost: 10.00, status: "In Stock" },
  { name: "Tamsulosin", supplier: "avison", form: "cap", dosage: "0.4", stock: "3 / 3 units", expiry_date: "May 1, 2028", price: 110.00, cost: 88.00, status: "In Stock" },
  { name: "Tv. Enalapril10", supplier: "Rahman sehat", form: "Tablet", dosage: "10Mg", stock: "15 / 15 units", expiry_date: "Apr 22, 2028", price: 80.00, cost: 70.00, status: "In Stock" },
  { name: "Pacimol plus", supplier: "pacific", form: "tab", dosage: "50/325", stock: "15 / 23 units", expiry_date: "Feb 1, 2028", price: 40.00, cost: 28.00, status: "In Stock" },
  { name: "Dilzem 30", supplier: "Gharzai naseri", form: "Tablet", dosage: "30Mg", stock: "13 / 13 units", expiry_date: "Jun 22, 2028", price: 60.00, cost: 55.00, status: "In Stock" },
  { name: "Snomol", supplier: "snow pharma", form: "tab", dosage: "500", stock: "9 / 9 units", expiry_date: "Jan 2, 2029", price: 20.00, cost: 10.00, status: "In Stock" },
  { name: "Atenolol 50", supplier: "Gharzai naseri", form: "Tablet", dosage: "50Mg", stock: "10 / 10 units", expiry_date: "Dec 22, 2028", price: 10.00, cost: 8.00, status: "In Stock" },
  { name: "Rosular 10", supplier: "Gharzai naseri", form: "Tablet", dosage: "10mg", stock: "2 / 2 units", expiry_date: "Sep 22, 2028", price: 30.00, cost: 20.00, status: "In Stock" },
  { name: "Ampress plus", supplier: "Benham", form: "Tablet", dosage: "5/50", stock: "12 / 12 units", expiry_date: "Mar 22, 2027", price: 40.00, cost: 25.00, status: "In Stock" },
  { name: "Massih samim", supplier: "", form: "Tablet", dosage: "5/40", stock: "8 / 8 units", expiry_date: "Apr 22, 2027", price: 35.00, cost: 35.00, status: "In Stock" },
  { name: "Amlovas10", supplier: "Abr Asia", form: "Tablet", dosage: "10mg", stock: "5 / 5 units", expiry_date: "Jan 22, 2027", price: 70.00, cost: 50.00, status: "In Stock" },
  { name: "Telmiwell80", supplier: "Fawad", form: "Tablet", dosage: "80mg", stock: "15 / 15 units", expiry_date: "Feb 22, 2027", price: 50.00, cost: 30.00, status: "In Stock" },
  { name: "Glimfex4", supplier: "Unimax", form: "Tablet", dosage: "4mg", stock: "18 / 18 units", expiry_date: "Apr 22, 2028", price: 90.00, cost: 75.00, status: "In Stock" },
  { name: "Glimfex 3", supplier: "Unimax", form: "Tablet", dosage: "3mg", stock: "4 / 4 units", expiry_date: "Jan 22, 2027", price: 50.00, cost: 30.00, status: "In Stock" },
  { name: "Piogli-850", supplier: "Zamen pharma", form: "Tablet", dosage: "850mg", stock: "18 / 18 units", expiry_date: "Oct 22, 2027", price: 60.00, cost: 50.00, status: "In Stock" },
  { name: "Debistal-GM", supplier: "Gharzai naseri", form: "Tablet", dosage: "2mg", stock: "10 / 10 units", expiry_date: "Oct 22, 2028", price: 68.00, cost: 56.00, status: "In Stock" },
  { name: "Snoglip 50/1000", supplier: "Snow pharma", form: "Tablet", dosage: "50/1000", stock: "7 / 9 units", expiry_date: "May 22, 2029", price: 102.00, cost: 86.00, status: "In Stock" },
  { name: "Calamin D", supplier: "Gharzai", form: "lotion", dosage: "8%", stock: "3 / 4 units", expiry_date: "Sep 1, 2027", price: 30.00, cost: 20.00, status: "In Stock" },
  { name: "Pregna plus", supplier: "Gharzai naseri", form: "Tablet", dosage: "B6", stock: "1 / 2 units", expiry_date: "Feb 22, 2029", price: 180.00, cost: 150.00, status: "In Stock" },
  { name: "Zempro plus", supplier: "Zafaran pharma", form: "sachet", dosage: "20/10", stock: "100 / 100 units", expiry_date: "Apr 1, 2028", price: 9.50, cost: 7.00, status: "In Stock" },
  { name: "Joint health", supplier: "Medreich", form: "Tablet", dosage: "5", stock: "36 / 36 units", expiry_date: "Mar 22, 2027", price: 100.00, cost: 80.00, status: "In Stock" },
  { name: "Stone Go", supplier: "vxl", form: "cap", dosage: "plus", stock: "1 / 1 units", expiry_date: "Aug 1, 2027", price: 350.00, cost: 280.00, status: "In Stock" },
  { name: "Vit C Chewbale", supplier: "Gharzai naseri", form: "Tablet", dosage: "250mg", stock: "15 / 15 units", expiry_date: "Nov 22, 2030", price: 20.00, cost: 15.00, status: "In Stock" },
  { name: "Kalsum", supplier: "farman vision food", form: "powder", dosage: "220g", stock: "1 / 4 units", expiry_date: "May 1, 2029", price: 100.00, cost: 80.00, status: "In Stock" },
  { name: "Cipromac-D", supplier: "Gharzai", form: "Drop", dosage: "10", stock: "24 / 24 units", expiry_date: "Dec 12, 2028", price: 50.00, cost: 25.00, status: "In Stock" },
  { name: "Moxitor-D", supplier: "Fawad", form: "Drop", dosage: "10", stock: "21 / 21 units", expiry_date: "Apr 16, 2028", price: 50.00, cost: 30.00, status: "In Stock" },
  { name: "Cetriben", supplier: "Benham", form: "Tablet", dosage: "10Mg", stock: "50 / 50 units", expiry_date: "Apr 24, 2028", price: 11.00, cost: 9.00, status: "In Stock" },
  { name: "Ambroter", supplier: "Gharzai naseri", form: "Syrup", dosage: "15/4", stock: "8 / 8 units", expiry_date: "Oct 24, 2028", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "OMB 3", supplier: "Gharzai naseri", form: "Capsule", dosage: "Omega 3", stock: "10 / 10 units", expiry_date: "Aug 24, 2029", price: 150.00, cost: 125.00, status: "In Stock" },
  { name: "Thyrox", supplier: "Massih samim", form: "Tablet", dosage: "50Mg", stock: "3 / 3 units", expiry_date: "Apr 22, 2027", price: 50.00, cost: 25.00, status: "In Stock" },
  { name: "Bacben-10", supplier: "Benham", form: "tab", dosage: "10mg", stock: "6 / 6 units", expiry_date: "Mar 1, 2028", price: 50.00, cost: 34.00, status: "In Stock" },
  { name: "Pcam", supplier: "Gharzai", form: "cap", dosage: "20", stock: "2 / 2 units", expiry_date: "Jan 1, 2027", price: 50.00, cost: 36.00, status: "In Stock" },
  { name: "Atromic 20", supplier: "Gharzai naseri", form: "Tablet", dosage: "20Mg", stock: "28 / 28 units", expiry_date: "Jan 22, 2027", price: 40.00, cost: 34.00, status: "In Stock" },
  { name: "Tampsas-D", supplier: "west-coast", form: "tab", dosage: "0.4", stock: "18 / 18 units", expiry_date: "Aug 1, 2028", price: 80.00, cost: 66.00, status: "In Stock" },
  { name: "Maxstin F", supplier: "Zamen pharma", form: "Tablet", dosage: "40/200", stock: "10 / 10 units", expiry_date: "Jan 22, 2028", price: 60.00, cost: 44.00, status: "In Stock" },
  { name: "Laroxib", supplier: "masih samim", form: "cap", dosage: "200", stock: "15 / 15 units", expiry_date: "Aug 2, 2028", price: 30.00, cost: 20.00, status: "In Stock" },
  { name: "Telza AM 10/80", supplier: "Massih samim", form: "Tablet", dosage: "10/80", stock: "18 / 18 units", expiry_date: "Feb 22, 2028", price: 55.00, cost: 45.00, status: "In Stock" },
  { name: "Telsan AM 5/40", supplier: "Massih samim", form: "Tablet", dosage: "5/40", stock: "8 / 8 units", expiry_date: "Apr 22, 2027", price: 40.00, cost: 35.00, status: "In Stock" },
  { name: "Naspro", supplier: "snow pharma", form: "tab", dosage: "500", stock: "7 / 7 units", expiry_date: "Jul 1, 2029", price: 55.00, cost: 40.00, status: "In Stock" },
  { name: "Bone care", supplier: "Zamen", form: "tab", dosage: "800,300", stock: "4 / 32 units", expiry_date: "Jun 1, 2028", price: 50.00, cost: 38.00, status: "Low Stock" },
  { name: "Mentafed", supplier: "Fawad", form: "tab", dosage: "800", stock: "15 / 20 units", expiry_date: "Apr 1, 2027", price: 30.00, cost: 45.00, status: "In Stock" },
  { name: "Mega-trib Forte", supplier: "Bam pharma", form: "Tablet", dosage: "30", stock: "4 / 13 units", expiry_date: "Nov 22, 2027", price: 120.00, cost: 100.00, status: "In Stock" },
  { name: "Sofvac", supplier: "masih samim", form: "powder", dosage: "100g", stock: "5 / 10 units", expiry_date: "Mar 1, 2028", price: 175.00, cost: 140.00, status: "In Stock" },
  { name: "Eurovit Forte", supplier: "Zamen pharma", form: "Capsule", dosage: "30cap", stock: "7 / 14 units", expiry_date: "Jun 22, 2027", price: 45.00, cost: 35.00, status: "In Stock" },
  { name: "Multibionta-M", supplier: "Gharzai naseri", form: "Capsule", dosage: "8/11", stock: "6 / 10 units", expiry_date: "Feb 22, 2027", price: 55.00, cost: 45.00, status: "In Stock" },
  { name: "Multi Son", supplier: "avison", form: "syp", dosage: "10 cal", stock: "9 / 10 units", expiry_date: "Jul 1, 2028", price: 110.00, cost: 88.00, status: "In Stock" },
  { name: "Erythromycin", supplier: "Gharzai", form: "syp", dosage: "200", stock: "2 / 2 units", expiry_date: "Oct 1, 2028", price: 80.00, cost: 66.00, status: "In Stock" },
  { name: "Mincy", supplier: "west-coast", form: "syp", dosage: "10", stock: "7 / 10 units", expiry_date: "Aug 1, 2028", price: 100.00, cost: 80.00, status: "In Stock" },
  { name: "Volafol", supplier: "Unimax", form: "Tablet", dosage: "5mg", stock: "13 / 13 units", expiry_date: "Mar 22, 2028", price: 30.00, cost: 24.00, status: "In Stock" },
  { name: "Vpmilop", supplier: "Zamen", form: "syp", dosage: "4mg", stock: "5 / 5 units", expiry_date: "Apr 1, 2028", price: 55.00, cost: 42.00, status: "In Stock" },
  { name: "Vitacid-D", supplier: "Nosher pharma", form: "Capsule", dosage: "30cap", stock: "5 / 5 units", expiry_date: "May 22, 2028", price: 195.00, cost: 165.00, status: "In Stock" },
  { name: "Vitacid-D", supplier: "nosher pharma", form: "cap", dosage: "epa,dha", stock: "4 / 4 units", expiry_date: "May 1, 2028", price: 190.00, cost: 156.00, status: "In Stock" },
  { name: "Vitamin C", supplier: "Gharzai", form: "Tab", dosage: "250", stock: "15 / 15 units", expiry_date: "Jan 1, 2030", price: 20.00, cost: 10.00, status: "In Stock" },
  { name: "Snomol", supplier: "snow pharma", form: "tab", dosage: "extra", stock: "9 / 9 units", expiry_date: "Jan 1, 2029", price: 20.00, cost: 10.00, status: "In Stock" },
  { name: "Snomol", supplier: "snow pharma", form: "tab", dosage: "500", stock: "34 / 34 units", expiry_date: "Aug 1, 2029", price: 30.00, cost: 13.00, status: "In Stock" },
  { name: "Snoprox", supplier: "snow pharma", form: "tab", dosage: "500", stock: "6 / 6 units", expiry_date: "Jul 1, 2029", price: 60.00, cost: 38.00, status: "In Stock" },
  { name: "Becobion", supplier: "Gharzai", form: "inj", dosage: "b1,b6,b12", stock: "17 / 17 units", expiry_date: "Mar 1, 2028", price: 20.00, cost: 9.00, status: "In Stock" },
  { name: "zem pro", supplier: "Zafaran pharma", form: "sachet", dosage: "10/40", stock: "10 / 10 units", expiry_date: "Apr 1, 2028", price: 100.00, cost: 70.00, status: "In Stock" },
  { name: "Vitamin", supplier: "Gharzai", form: "tab", dosage: "B6", stock: "5 / 5 units", expiry_date: "Jan 1, 2029", price: 10.00, cost: 6.00, status: "In Stock" },
  { name: "Ringer", supplier: "Gharzai", form: "infusion", dosage: "1000ml", stock: "5 / 5 units", expiry_date: "Jul 1, 2029", price: 60.00, cost: 36.00, status: "In Stock" },
  { name: "Nevakson", supplier: "Gharzai", form: "vial", dosage: "1GR", stock: "20 / 20 units", expiry_date: "Dec 1, 2027", price: 100.00, cost: 72.00, status: "In Stock" },
  { name: "Ondasetron", supplier: "Gharzai", form: "tab", dosage: "8", stock: "5 / 5 units", expiry_date: "Mar 1, 2028", price: 40.00, cost: 23.00, status: "In Stock" },
  { name: "neurobion", supplier: "Gharzai", form: "Tab", dosage: "b1,b6,b12", stock: "30 / 30 units", expiry_date: "Dec 1, 2027", price: 60.00, cost: 39.00, status: "In Stock" },
  { name: "Metodine", supplier: "Gharzai", form: "Tab", dosage: "500/100", stock: "12 / 12 units", expiry_date: "Oct 1, 2027", price: 70.00, cost: 44.80, status: "In Stock" },
  { name: "Cranberry", supplier: "gharzai naseri", form: "powder", dosage: "e", stock: "4 / 3 units", expiry_date: "Oct 1, 2027", price: 100.00, cost: 76.00, status: "In Stock" },
  { name: "Azithromycin", supplier: "gharzai naseri", form: "tab", dosage: "500", stock: "10 / 10 units", expiry_date: "Jan 1, 2028", price: 110.00, cost: 93.00, status: "In Stock" },
  { name: "axemax", supplier: "gharzai naseri", form: "tab", dosage: "0.5", stock: "30 / 30 units", expiry_date: "Jan 1, 2028", price: 20.00, cost: 11.00, status: "In Stock" },
  { name: "urinaq", supplier: "Gharzai", form: "syrup", dosage: "1,315", stock: "3 / 3 units", expiry_date: "Apr 2, 2028", price: 80.00, cost: 64.00, status: "In Stock" },
  { name: "Neuro One", supplier: "Fawad", form: "Syrup", dosage: "li", stock: "6 / 6 units", expiry_date: "Apr 1, 2029", price: 140.00, cost: 112.00, status: "In Stock" },
  { name: "Neuro One", supplier: "Fawad", form: "Syrup", dosage: "plus", stock: "3 / 3 units", expiry_date: "Oct 2, 2027", price: 160.00, cost: 128.00, status: "In Stock" },
  { name: "Betacortid N", supplier: "Avison pharma", form: "Pom", dosage: "?", stock: "5 / 5 units", expiry_date: "Jun 16, 2028", price: 35.00, cost: 22.00, status: "In Stock" },
  { name: "Eryth", supplier: "Gharzai naseri", form: "Gel", dosage: "2g", stock: "10 / 10 units", expiry_date: "Feb 16, 2028", price: 35.00, cost: 22.00, status: "In Stock" },
  { name: "Profen", supplier: "west-coast", form: "Syp", dosage: "plus", stock: "11 / 11 units", expiry_date: "Sep 1, 2028", price: 70.00, cost: 56.00, status: "In Stock" },
  { name: "Zinc oxide", supplier: "Fawad", form: "Pom", dosage: "25%", stock: "3 / 3 units", expiry_date: "Jul 16, 2027", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Ondamet", supplier: "breston pharma", form: "Drop", dosage: "30", stock: "7 / 7 units", expiry_date: "May 5, 2028", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Beenatears", supplier: "Fawad", form: "Drop", dosage: "0,5%", stock: "6 / 7 units", expiry_date: "Mar 16, 2029", price: 80.00, cost: 60.00, status: "In Stock" },
  { name: "Cefirag 100", supplier: "Gharzai naseri", form: "Syrup", dosage: "100mg", stock: "4 / 4 units", expiry_date: "Jan 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Kiidiac", supplier: "Gharzai naseri", form: "Syrup", dosage: "100ml", stock: "5 / 5 units", expiry_date: "Nov 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Azirin", supplier: "Gharzai naseri", form: "Syrup", dosage: "200mg", stock: "6 / 6 units", expiry_date: "Jan 16, 2028", price: 90.00, cost: 70.00, status: "In Stock" },
  { name: "Calgip", supplier: "Gharzai naseri", form: "Syrup", dosage: "D3", stock: "3 / 3 units", expiry_date: "Jan 16, 2028", price: 70.00, cost: 55.00, status: "In Stock" },
  { name: "Prostatan", supplier: "Gharzai naseri", form: "Drop", dosage: "30ml", stock: "4 / 4 units", expiry_date: "Oct 16, 2029", price: 110.00, cost: 85.00, status: "In Stock" },
  { name: "Nasarin", supplier: "Gharzai naseri", form: "Spray", dosage: "120", stock: "1 / 1 units", expiry_date: "Feb 16, 2027", price: 210.00, cost: 180.00, status: "In Stock" },
  { name: "San Vi Kol", supplier: "Avison pharma", form: "Drop", dosage: "30ml", stock: "6 / 6 units", expiry_date: "Apr 16, 2028", price: 100.00, cost: 80.00, status: "In Stock" },
  { name: "Rosurux-F", supplier: "Gharzai naseri", form: "Tablet", dosage: "20/160", stock: "6 / 6 units", expiry_date: "Feb 22, 2027", price: 40.00, cost: 30.00, status: "In Stock" },
  { name: "Cosart50", supplier: "Gharzai naseri", form: "Tablet", dosage: "50mg", stock: "4 / 4 units", expiry_date: "May 22, 2027", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Cosart H", supplier: "Gharzai naseri", form: "Tablet", dosage: "H", stock: "54 / 54 units", expiry_date: "May 22, 2027", price: 50.00, cost: 40.00, status: "In Stock" },
  { name: "Majezik", supplier: "Sanovel", form: "Tab", dosage: "100mg", stock: "7 / 7 units", expiry_date: "Sep 1, 2028", price: 50.00, cost: 30.00, status: "In Stock" },
  { name: "Cardon50", supplier: "Gharzai naseri", form: "Tablet", dosage: "50mg", stock: "7 / 7 units", expiry_date: "May 22, 2029", price: 35.00, cost: 25.00, status: "In Stock" },
  { name: "Novafen", supplier: "Gharzai", form: "cap", dosage: "plus", stock: "9 / 20 units", expiry_date: "Jul 1, 2027", price: 50.00, cost: 30.00, status: "In Stock" },
  { name: "Brocuf", supplier: "Gharzai naseri", form: "Syrup", dosage: "120ml", stock: "4 / 6 units", expiry_date: "Nov 24, 2027", price: 50.00, cost: 35.00, status: "In Stock" },
  { name: "Loreex-Fast", supplier: "snow pharma", form: "tab", dosage: "8mg", stock: "2 / 3 units", expiry_date: "Nov 1, 2027", price: 60.00, cost: 48.00, status: "In Stock" },
  { name: "Atorvastatin20", supplier: "Rahman sehat", form: "Tablet", dosage: "20Mg", stock: "6 / 6 units", expiry_date: "May 22, 2027", price: 50.00, cost: 44.00, status: "In Stock" },
  { name: "Hosavir", supplier: "Bam", form: "Pom", dosage: "??", stock: "5 / 5 units", expiry_date: "Dec 16, 2026", price: 50.00, cost: 40.00, status: "Expiring Soon" },
  { name: "Ambroter", supplier: "farid", form: "Syrup", dosage: "CC", stock: "3 / 3 units", expiry_date: "Oct 1, 2028", price: 50.00, cost: 40.00, status: "In Stock" }
];

function parseStock(stockStr) {
  const match = stockStr.match(/(\d+)\s*\/\s*(\d+)\s*units?/i);
  if (match) {
    return { available: parseInt(match[1]), total: parseInt(match[2]) };
  }
  return { available: 0, total: 0 };
}

function parseExpiryDate(dateStr) {
  return new Date(dateStr);
}

function normalizeForm(form) {
  const f = form.toLowerCase().trim();
  const map = {
    'tab': 'Tablet',
    'tablet': 'Tablet',
    'cap': 'Capsule',
    'capsule': 'Capsule',
    'syp': 'Syrup',
    'syrup': 'Syrup',
    'inj': 'Injection',
    'infusion': 'Infusion',
    'drop': 'Drops',
    'drops': 'Drops',
    'pom': 'Cream',
    'cream': 'Cream',
    'gel': 'Gel',
    'sus': 'Suspension',
    'suspension': 'Suspension',
    'sachet': 'Sachet',
    'powder': 'Powder',
    'spray': 'Spray',
    'lotion': 'Lotion',
    'vial': 'Vial',
    'inhelar': 'Inhaler',
    'pampers': 'Other',
    'mothwash': 'Mouthwash',
  };
  return map[f] || form;
}

function normalizeUnit(form) {
  const f = form.toLowerCase().trim();
  if (['tab', 'tablet', 'cap', 'capsule'].includes(f)) return 'tablet';
  if (['syp', 'syrup', 'inj', 'infusion', 'drop', 'drops', 'sus', 'suspension'].includes(f)) return 'ml';
  if (['powder', 'sachet'].includes(f)) return 'g';
  if (['spray', 'lotion', 'cream', 'gel', 'pom'].includes(f)) return 'tube';
  if (['vial'].includes(f)) return 'vial';
  if (['inhelar'].includes(f)) return 'inhaler';
  return 'unit';
}

async function main() {
  await mongoose.connect(URI);
  const db = mongoose.connection.db;

  if (CLEAN) {
    for (const c of [
      "medicinestocks",
      "medicines",
      "medicinecategories",
      "suppliers",
    ]) {
      await db.collection(c).deleteMany({});
    }
    console.log("Cleaned collections");
  }

  // Wipe prior data to keep deterministic
  for (const c of [
    "medicinestocks",
    "medicines",
    "medicinecategories",
    "suppliers",
  ]) {
    await db.collection(c).deleteMany({});
  }

  // Collect unique suppliers
  const supplierNames = new Set();
  rawMedicines.forEach(m => {
    if (m.supplier && m.supplier.trim()) {
      supplierNames.add(m.supplier.trim());
    }
  });

  // Create default category
  const defaultCat = {
    _id: oid(),
    categoryId: "CATGEN01",
    name: "General Medicines",
    isActive: true,
    sortOrder: 0,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("medicinecategories").insertOne(defaultCat);

  // Create suppliers
  const supplierMap = new Map();
  let supCounter = 1;
  for (const name of supplierNames) {
    const supId = `SUP${String(supCounter).padStart(4, '0')}`;
    supCounter++;
    const sup = {
      _id: oid(),
      supplierId: supId,
      name: name,
      phone: "0000000000",
      currentBalance: 0,
      isActive: true,
      category: "pharmacy",
      createdAt: now,
      updatedAt: now,
    };
    await db.collection("suppliers").insertOne(sup);
    supplierMap.set(name, { _id: sup._id, supplierId: supId });
  }

  // Handle empty supplier
  const emptySup = {
    _id: oid(),
    supplierId: "SUP0000",
    name: "Unknown Supplier",
    phone: "0000000000",
    currentBalance: 0,
    isActive: true,
    category: "pharmacy",
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("suppliers").insertOne(emptySup);
  supplierMap.set("", { _id: emptySup._id, supplierId: "SUP0000" });

  // Create medicines - group by name+supplier+dosage to avoid duplicates
  const medicineMap = new Map();
  const stockData = [];

  for (const item of rawMedicines) {
    const key = `${item.name}|${item.supplier}|${item.dosage}`;
    const stockInfo = parseStock(item.stock);
    const expiryDate = parseExpiryDate(item.expiry_date);
    const form = normalizeForm(item.form);
    const unit = normalizeUnit(item.form);

    if (!medicineMap.has(key)) {
      const medId = `MED${String(medicineMap.size + 1).padStart(6, '0')}`;
      const medicine = {
        _id: oid(),
        medicineId: medId,
        name: item.name,
        genericName: item.name,
        category: defaultCat._id,
        form: form,
        dosage: item.dosage,
        strength: item.dosage,
        unit: unit,
        minimumStock: 10,
        reorderLevel: 20,
        reorderQuantity: 50,
        purchasePrice: item.cost,
        sellingPrice: item.price,
        taxRate: 0,
        discountAllowed: true,
        maxDiscountPercent: 10,
        requiresPrescription: false,
        controlledSubstance: false,
        isActive: true,
        manufacturer: item.supplier || "Unknown",
        createdAt: now,
        updatedAt: now,
      };
      medicineMap.set(key, { ...medicine, stockInfo, expiryDate, supplier: item.supplier });
    } else {
      // Add stock to existing medicine
      const existing = medicineMap.get(key);
      existing.stockInfo.available += stockInfo.available;
      existing.stockInfo.total += stockInfo.total;
      // Use earliest expiry
      if (expiryDate < existing.expiryDate) {
        existing.expiryDate = expiryDate;
      }
    }
  }

  // Insert medicines
  const medicinesToInsert = [];
  const medIdMap = new Map();
  for (const [key, med] of medicineMap.entries()) {
    medicinesToInsert.push(med);
    medIdMap.set(key, med._id);
  }
  await db.collection("medicines").insertMany(medicinesToInsert);
  console.log(`Inserted ${medicinesToInsert.length} unique medicines`);

  // Create stock batches
  const stocksToInsert = [];
  const adminId = oid("6afc505f406fd592e10a95e8");

  for (const [key, med] of medicineMap.entries()) {
    const supplierInfo = supplierMap.get(med.supplier) || supplierMap.get("");
    const stock = {
      _id: oid(),
      medicine: med._id,
      batchNumber: `BATCH-${String(stocksToInsert.length + 1).padStart(5, '0')}`,
      expiryDate: med.expiryDate,
      quantity: med.stockInfo.total,
      reservedQuantity: 0,
      availableQuantity: med.stockInfo.available,
      unitCost: med.purchasePrice,
      sellingPrice: med.sellingPrice,
      supplier: supplierInfo._id,
      status: med.stockInfo.available > 0 ? "available" : "depleted",
      receivedDate: now,
      receivedBy: adminId,
      createdAt: now,
      updatedAt: now,
    };
    stocksToInsert.push(stock);
  }
  await db.collection("medicinestocks").insertMany(stocksToInsert);
  console.log(`Inserted ${stocksToInsert.length} stock batches`);

  // Print summary
  const stats = {
    categories: 1,
    suppliers: supplierMap.size + 1,
    medicines: medicinesToInsert.length,
    stockBatches: stocksToInsert.length,
  };
  console.log("Seed complete.");
  console.log(JSON.stringify(stats, null, 2));

  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});