// lib/models/index.ts
// Import all models to ensure they are registered with Mongoose

export * from "./AdminApprovalRequest";
export * from "./Admission";
export * from "./APILog";
export * from "./Appointment";
export * from "./Billing";
export * from "./CashAtHand";
export * from "./CashAudit";
export * from "./CashFloat";
export * from "./CashReconciliation";
export * from "./DailyExpense";
export * from "./DailyRecord";
export * from "./MarkedTransaction";
export * from "./DiscountRequest";
export * from "./Expense";
export * from "./Invoice";
export * from "./LabTest";
export * from "./LabTestTemplate";
export * from "./LabTestMasterCatalog";
export * from "./LabProduct";
export * from "./LabProductBatch";
export * from "./LabStockMovement";
export * from "./LabPurchaseOrder";
export * from "./LabConsumption";
export * from "./LabTestConsumable";
export * from "./PayrollRun";
export * from "./SalaryAdvance";
export * from "./ClinicExpense";
export * from "./HeldSale";
export * from "./MedicalRecord";
export * from "./Medicine";
export * from "./MedicineCategory";
export * from "./MedicineIssue";
export * from "./MedicineStock";
export * from "./GenericMedicine";
export * from "./GenericMedicineIngredient";
export * from "./GenericMedicineSynonym";
export * from "./DosageForm";
export * from "./MedicineUnit";
export * from "./MedicinePackageConversion";
export * from "./Patient";
export * from "./Payment";
export * from "./PharmacySale";
export * from "./Prescription";
export * from "./PurchaseOrder";
export * from "./RadiologyTemplate";
export * from "./RadiologyService";
export * from "./SalesReturn";
export * from "./ServiceDepartment";
export * from "./Session";
export * from "./StockMovement";
export * from "./Supplier";
export * from "./TestResult";
export * from "./User";
export * from "./Warehouse";
export * from "./WarehouseBatch";
export * from "./WarehouseTransfer";
export * from "./CashierSession";

// Import specific models from files with multiple exports to avoid conflicts
export {
  DentalService,
  ImagingService,
  EmergencyService,
  OpdService,
  LaboratoryService,
  OTService,
} from "./DentalService";
