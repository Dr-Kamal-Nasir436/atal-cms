// app/api/pharmacy/reports/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { PharmacySale } from "@/lib/models/PharmacySale";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { Medicine } from "@/lib/models/Medicine";
import { PurchaseOrder } from "@/lib/models/PurchaseOrder";
import { StockMovement } from "@/lib/models/StockMovement";
import { SalesReturn } from "@/lib/models/SalesReturn";
import { CashierSession } from "@/lib/models/CashierSession";
import { getTokenPayload } from "@/lib/auth/jwt";

export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !(
      payload.role === "admin" ||
      payload.role === "pharmacist" ||
      payload.role === "pharmacy_head"
    )
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isPharmacist = payload.role === "pharmacist";
  const isPharmacyHead = payload.role === "pharmacy_head";
  const isAdmin = payload.role === "admin";

  try {
    const { searchParams } = new URL(req.url);
    const reportType = searchParams.get("type") || "dashboard";
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const dateFilter: any = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);

    // Pharmacists cannot access financial reports
    if (isPharmacist && ["sales", "profitability", "purchases", "cashier", "returns"].includes(reportType)) {
      return NextResponse.json(
        { success: false, error: "Forbidden. Pharmacists cannot access financial reports." },
        { status: 403 },
      );
    }

    switch (reportType) {
      case "dashboard": {
        // Dashboard summary
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const [
          todaySales,
          todayTransactions,
          lowStockCount,
          expiringSoonCount,
          expiredCount,
          totalStockValue,
          pendingReturns,
        ] = await Promise.all([
          PharmacySale.aggregate([
            {
              $match: {
                saleDate: { $gte: today, $lt: tomorrow },
                status: "completed",
              },
            },
            { $group: { _id: null, total: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
          ]),
          PharmacySale.countDocuments({
            saleDate: { $gte: today, $lt: tomorrow },
            status: "completed",
          }),
          MedicineStock.countDocuments({
            availableQuantity: { $lte: 20 },
            status: { $in: ["available", "partial"] },
          }),
          MedicineStock.countDocuments({
            expiryDate: { $gte: today, $lte: new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000) },
            status: { $in: ["available", "partial"] },
          }),
          MedicineStock.countDocuments({
            expiryDate: { $lt: today },
            status: { $ne: "expired" },
          }),
          MedicineStock.aggregate([
            { $match: { status: { $in: ["available", "partial"] } } },
            { $group: { _id: null, total: { $sum: { $multiply: ["$quantity", "$unitCost"] } } } },
          ]),
          SalesReturn.countDocuments({ refundStatus: "pending" }),
        ]);

        const dashboardData: any = {
          todayTransactions: todayTransactions,
          lowStockItems: lowStockCount,
          expiringSoonItems: expiringSoonCount,
          expiredItems: expiredCount,
          pendingReturns,
        };

        // Financial aggregates are not exposed to pharmacists.
        if (!isPharmacist) {
          dashboardData.todayRevenue = todaySales[0]?.total || 0;
          dashboardData.totalStockValue = totalStockValue[0]?.total || 0;
        }

        return NextResponse.json({
          success: true,
          data: dashboardData,
        });
      }

      case "sales": {
        // Sales report
        const matchStage: any = { status: "completed" };
        if (Object.keys(dateFilter).length > 0) {
          matchStage.saleDate = dateFilter;
        }

        const [
          summary,
          byPaymentMethod,
          bySaleType,
          topMedicines,
          dailyTrend,
        ] = await Promise.all([
          PharmacySale.aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: "$totalAmount" },
                totalCost: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", { $multiply: ["$$this.quantity", "$$this.costPrice"] }] },
                    },
                  },
                },
                totalProfit: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", "$$this.profit"] },
                    },
                  },
                },
                totalDiscounts: { $sum: "$discountAmount" },
                totalTax: { $sum: "$taxAmount" },
                transactionCount: { $sum: 1 },
                avgTransactionValue: { $avg: "$totalAmount" },
              },
            },
          ]),
          PharmacySale.aggregate([
            { $match: matchStage },
            { $group: { _id: "$paymentMethod", total: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
            { $sort: { total: -1 } },
          ]),
          PharmacySale.aggregate([
            { $match: matchStage },
            { $group: { _id: "$saleType", total: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
            { $sort: { total: -1 } },
          ]),
          PharmacySale.aggregate([
            { $match: matchStage },
            { $unwind: "$items" },
            {
              $group: {
                _id: "$items.medicine",
                name: { $first: "$items.name" },
                totalQuantity: { $sum: "$items.quantity" },
                totalRevenue: { $sum: "$items.totalPrice" },
                totalProfit: { $sum: "$items.profit" },
                avgPrice: { $avg: "$items.unitPrice" },
              },
            },
            { $sort: { totalRevenue: -1 } },
            { $limit: 20 },
            {
              $lookup: {
                from: "medicines",
                localField: "_id",
                foreignField: "_id",
                as: "medicine",
              },
            },
            { $unwind: { path: "$medicine", preserveNullAndEmptyArrays: true } },
          ]),
          PharmacySale.aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$saleDate" } },
                revenue: { $sum: "$totalAmount" },
                transactions: { $sum: 1 },
                profit: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", "$$this.profit"] },
                    },
                  },
                },
              },
            },
            { $sort: { _id: 1 } },
          ]),
        ]);

        return NextResponse.json({
          success: true,
          data: {
            summary: summary[0] || {
              totalRevenue: 0,
              totalCost: 0,
              totalProfit: 0,
              totalDiscounts: 0,
              totalTax: 0,
              transactionCount: 0,
              avgTransactionValue: 0,
            },
            byPaymentMethod,
            bySaleType,
            topMedicines,
            dailyTrend,
          },
        });
      }

      case "inventory": {
        // Inventory report
        const [
          stockSummary,
          lowStock,
          expiringSoon,
          expired,
          stockValueByMedicine,
          slowMoving,
        ] = await Promise.all([
          MedicineStock.aggregate([
            {
              $group: {
                _id: null,
                totalItems: { $sum: 1 },
                totalQuantity: { $sum: "$quantity" },
                totalAvailable: { $sum: "$availableQuantity" },
                totalValue: { $sum: { $multiply: ["$quantity", "$unitCost"] } },
                avgValue: { $avg: { $multiply: ["$quantity", "$unitCost"] } },
              },
            },
          ]),
          MedicineStock.find({
            availableQuantity: { $lte: 20 },
            status: { $in: ["available", "partial"] },
          })
            .populate("medicine", "name form dosage")
            .populate("supplier", "name")
            .sort({ availableQuantity: 1 })
            .limit(50),
          MedicineStock.find({
            expiryDate: {
              $gte: new Date(),
              $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
            status: { $in: ["available", "partial"] },
          })
            .populate("medicine", "name form dosage")
            .populate("supplier", "name")
            .sort({ expiryDate: 1 })
            .limit(50),
          MedicineStock.find({
            expiryDate: { $lt: new Date() },
            status: { $ne: "expired" },
          })
            .populate("medicine", "name form dosage")
            .populate("supplier", "name")
            .sort({ expiryDate: 1 })
            .limit(50),
          MedicineStock.aggregate([
            { $match: { status: { $in: ["available", "partial"] } } },
            {
              $lookup: {
                from: "medicines",
                localField: "medicine",
                foreignField: "_id",
                as: "medicine",
              },
            },
            { $unwind: "$medicine" },
            {
              $group: {
                _id: "$medicine.name",
                totalValue: { $sum: { $multiply: ["$quantity", "$unitCost"] } },
                itemCount: { $sum: 1 },
              },
            },
            { $sort: { totalValue: -1 } },
          ]),
          MedicineStock.aggregate([
            { $match: { status: { $in: ["available", "partial"] }, quantity: { $gt: 0 } } },
            {
              $lookup: {
                from: "stockmovements",
                localField: "_id",
                foreignField: "medicineStock",
                as: "movements",
              },
            },
            {
              $addFields: {
                lastMovement: { $max: "$movements.createdAt" },
                totalOut: {
                  $sum: {
                    $map: {
                      input: "$movements",
                      as: "m",
                      in: {
                        $cond: [{ $lt: ["$$m.quantity", 0] }, { $abs: "$$m.quantity" }, 0],
                      },
                    },
                  },
                },
              },
            },
            { $match: { totalOut: { $lt: 10 } } },
            { $sort: { lastMovement: 1 } },
            { $limit: 20 },
            {
              $lookup: {
                from: "medicines",
                localField: "medicine",
                foreignField: "_id",
                as: "medicine",
              },
            },
            { $unwind: { path: "$medicine", preserveNullAndEmptyArrays: true } },
          ]),
        ]);

        const inventorySummary: any = stockSummary[0] || {
          totalItems: 0,
          totalQuantity: 0,
          totalAvailable: 0,
        };

        const inventoryData: any = {
          summary: inventorySummary,
          lowStock,
          expiringSoon,
          expired,
          slowMoving,
        };

        // Stock valuation is financial information and is hidden from pharmacists.
        if (!isPharmacist) {
          inventorySummary.totalValue = inventorySummary.totalValue || 0;
          inventorySummary.avgValue = inventorySummary.avgValue || 0;
          inventoryData.stockValueByMedicine = stockValueByMedicine;
        }

        return NextResponse.json({
          success: true,
          data: inventoryData,
        });
      }

      case "purchases": {
        // Purchase report
        const matchStage: any = { status: { $in: ["ordered", "partial", "received"] } };
        if (Object.keys(dateFilter).length > 0) {
          matchStage.orderDate = dateFilter;
        }

        const [
          summary,
          bySupplier,
          byStatus,
          pendingReceipts,
        ] = await Promise.all([
          PurchaseOrder.aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                totalAmount: { $sum: "$totalAmount" },
                totalPaid: { $sum: "$paidAmount" },
                totalBalance: { $sum: "$balance" },
              },
            },
          ]),
          PurchaseOrder.aggregate([
            { $match: matchStage },
            {
              $lookup: { from: "suppliers", localField: "supplier", foreignField: "_id", as: "supplier" },
            },
            { $unwind: "$supplier" },
            {
              $group: {
                _id: "$supplier.name",
                totalOrders: { $sum: 1 },
                totalAmount: { $sum: "$totalAmount" },
                totalBalance: { $sum: "$balance" },
              },
            },
            { $sort: { totalAmount: -1 } },
          ]),
          PurchaseOrder.aggregate([
            { $match: matchStage },
            { $group: { _id: "$status", count: { $sum: 1 }, total: { $sum: "$totalAmount" } } },
          ]),
          PurchaseOrder.find({ status: { $in: ["ordered", "partial"] } })
            .populate("supplier", "name contactPerson phone")
            .populate({
              path: "items.medicine",
              select: "name form dosage",
            })
            .sort({ expectedDeliveryDate: 1 })
            .limit(20),
        ]);

        return NextResponse.json({
          success: true,
          data: {
            summary: summary[0] || {
              totalOrders: 0,
              totalAmount: 0,
              totalPaid: 0,
              totalBalance: 0,
            },
            bySupplier,
            byStatus,
            pendingReceipts,
          },
        });
      }

      case "returns": {
        // Returns report
        const matchStage: any = {};
        if (Object.keys(dateFilter).length > 0) {
          matchStage.createdAt = dateFilter;
        }

        const [
          summary,
          byReason,
          byRefundStatus,
          topReturnedMedicines,
        ] = await PromiseAll([
          SalesReturn.aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: null,
                totalReturns: { $sum: 1 },
                totalRefundAmount: { $sum: "$totalRefund" },
                totalItemsReturned: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", "$$this.returnQuantity"] },
                    },
                  },
                },
              },
            },
          ]),
          SalesReturn.aggregate([
            { $match: matchStage },
            { $unwind: "$items" },
            { $group: { _id: "$items.reason", count: { $sum: 1 }, quantity: { $sum: "$items.returnQuantity" } } },
            { $sort: { count: -1 } },
          ]),
          SalesReturn.aggregate([
            { $match: matchStage },
            { $group: { _id: "$refundStatus", count: { $sum: 1 }, total: { $sum: "$totalRefund" } } },
          ]),
          SalesReturn.aggregate([
            { $match: matchStage },
            { $unwind: "$items" },
            {
              $group: {
                _id: "$items.medicine",
                name: { $first: "$items.name" },
                totalReturned: { $sum: "$items.returnQuantity" },
                totalRefund: { $sum: "$items.totalRefund" },
              },
            },
            { $sort: { totalReturned: -1 } },
            { $limit: 20 },
          ]),
        ]);

        return NextResponse.json({
          success: true,
          data: {
            summary: summary[0] || {
              totalReturns: 0,
              totalRefundAmount: 0,
              totalItemsReturned: 0,
            },
            byReason,
            byRefundStatus,
            topReturnedMedicines,
          },
        });
      }

      case "cashier": {
        // Cashier performance report
        const matchStage: any = { status: { $ne: "open" } };
        if (Object.keys(dateFilter).length > 0) {
          matchStage.openedAt = dateFilter;
        }

        const [
          summary,
          byCashier,
          sessions,
        ] = await Promise.all([
          CashierSession.aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: null,
                totalSessions: { $sum: 1 },
                totalSales: { $sum: "$totalSales" },
                totalCash: { $sum: "$totalCashSales" },
                totalCard: { $sum: "$totalCardSales" },
                totalInsurance: { $sum: "$totalInsuranceSales" },
                totalMobile: { $sum: "$totalMobileSales" },
                totalCredit: { $sum: "$totalCreditSales" },
                totalRefunds: { $sum: "$totalRefunds" },
                totalDiscounts: { $sum: "$totalDiscounts" },
                totalTransactions: { $sum: "$transactionCount" },
                totalCashDiff: { $sum: "$cashDifference" },
              },
            },
          ]),
          CashierSession.aggregate([
            { $match: matchStage },
            {
              $lookup: { from: "users", localField: "cashier", foreignField: "_id", as: "cashier" },
            },
            { $unwind: "$cashier" },
            {
              $group: {
                _id: "$cashier.name",
                sessions: { $sum: 1 },
                totalSales: { $sum: "$totalSales" },
                totalTransactions: { $sum: "$transactionCount" },
                totalCashDiff: { $sum: "$cashDifference" },
              },
            },
            { $sort: { totalSales: -1 } },
          ]),
          CashierSession.find(matchStage)
            .populate("cashier", "name")
            .populate("openedBy", "name")
            .populate("closedBy", "name")
            .sort({ openedAt: -1 })
            .limit(50),
        ]);

        return NextResponse.json({
          success: true,
          data: {
            summary: summary[0] || {
              totalSessions: 0,
              totalSales: 0,
              totalCash: 0,
              totalCard: 0,
              totalInsurance: 0,
              totalMobile: 0,
              totalCredit: 0,
              totalRefunds: 0,
              totalDiscounts: 0,
              totalTransactions: 0,
              totalCashDiff: 0,
            },
            byCashier,
            sessions,
          },
        });
      }

      case "profitability": {
        // Profitability analysis
        const matchStage: any = { status: "completed" };
        if (Object.keys(dateFilter).length > 0) {
          matchStage.saleDate = dateFilter;
        }

        const [
          overall,
          byMedicine,
          byGeneric,
          dailyProfit,
        ] = await Promise.all([
          PharmacySale.aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: "$totalAmount" },
                totalCost: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", { $multiply: ["$$this.quantity", "$$this.costPrice"] }] },
                    },
                  },
                },
                totalProfit: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", "$$this.profit"] },
                    },
                  },
                },
                totalDiscounts: { $sum: "$discountAmount" },
              },
            },
          ]),
          PharmacySale.aggregate([
            { $match: matchStage },
            { $unwind: "$items" },
            {
              $group: {
                _id: "$items.medicine",
                name: { $first: "$items.name" },
                totalQuantity: { $sum: "$items.quantity" },
                totalRevenue: { $sum: "$items.totalPrice" },
                totalCost: { $sum: { $multiply: ["$items.quantity", "$items.costPrice"] } },
                totalProfit: { $sum: "$items.profit" },
                avgMargin: { $avg: { $divide: ["$items.profit", "$items.totalPrice"] } },
              },
            },
            { $sort: { totalProfit: -1 } },
            { $limit: 30 },
          ]),
          PharmacySale.aggregate([
            { $match: matchStage },
            { $unwind: "$items" },
            {
              $lookup: {
                from: "medicines",
                localField: "items.medicine",
                foreignField: "_id",
                as: "medicine",
              },
            },
            { $unwind: { path: "$medicine", preserveNullAndEmptyArrays: true } },
            {
              $group: {
                _id: "$medicine.genericName",
                totalRevenue: { $sum: "$items.totalPrice" },
                totalCost: { $sum: { $multiply: ["$items.quantity", "$items.costPrice"] } },
                totalProfit: { $sum: "$items.profit" },
                itemCount: { $sum: 1 },
              },
            },
            { $sort: { totalProfit: -1 } },
          ]),
          PharmacySale.aggregate([
            { $match: matchStage },
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$saleDate" } },
                revenue: { $sum: "$totalAmount" },
                cost: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", { $multiply: ["$$this.quantity", "$$this.costPrice"] }] },
                    },
                  },
                },
                profit: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", "$$this.profit"] },
                    },
                  },
                },
                totalRevenue: {
                  $sum: {
                    $reduce: {
                      input: "$items",
                      initialValue: 0,
                      in: { $add: ["$$value", "$$this.totalPrice"] },
                    },
                  },
                },
              },
            },
            { $sort: { _id: 1 } },
          ]),
        ]);

        const overallResult = overall[0] || {
          totalRevenue: 0,
          totalCost: 0,
          totalProfit: 0,
          totalDiscounts: 0,
        };
        overallResult.profitMargin =
          overallResult.totalRevenue > 0
            ? (overallResult.totalProfit / overallResult.totalRevenue) * 100
            : 0;

        const dailyProfitWithMargin = dailyProfit.map((d: any) => ({
          _id: d._id,
          revenue: d.revenue,
          cost: d.cost,
          profit: d.profit,
          margin: d.totalRevenue > 0 ? (d.profit / d.totalRevenue) * 100 : 0,
        }));

        return NextResponse.json({
          success: true,
          data: {
            overall: overallResult,
            byMedicine,
            byGeneric,
            dailyProfit: dailyProfitWithMargin,
          },
        });
      }

      default:
        return NextResponse.json(
          { success: false, error: "Invalid report type" },
          { status: 400 },
        );
    }
  } catch (error: any) {
    console.error("Error generating report:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to generate report" },
      { status: 500 },
    );
  }
}

// Helper function for Promise.all
function PromiseAll(promises: Promise<any>[]) {
  return Promise.all(promises);
}