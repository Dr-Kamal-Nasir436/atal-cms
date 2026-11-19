// app/finance-manager/attendance/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  UserPlus,
  RefreshCw,
  Printer,
  DollarSign,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  Users,
  AlertTriangle,
} from "lucide-react";

interface Employee {
  _id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  department?: string;
  designation?: string;
  availability?: {
    startTime: string;
    endTime: string;
    breakStart?: string;
    breakEnd?: string;
  };
}

interface AttendanceRecord {
  _id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  status: "present" | "absent" | "half_day";
  startTime: string;
  endTime: string;
  workHours: number;
}

export default function AttendancePage() {
  const { user } = useAuthStore();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [generateLoading, setGenerateLoading] = useState(false);
  const [createEmployeeOpen, setCreateEmployeeOpen] = useState(false);
  const [payrollWarningOpen, setPayrollWarningOpen] = useState(false);
  const [payrollPreviewOpen, setPayrollPreviewOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [attendanceRecords, setAttendanceRecords] = useState<
    Map<string, AttendanceRecord>
  >(new Map());
  const [hasChanges, setHasChanges] = useState(false);

  // New Employee Form State
  const [newEmployee, setNewEmployee] = useState({
    name: "",
    email: "",
    phone: "",
    role: "staff",
    department: "",
    designation: "",
    password: "",
    joiningDate: new Date().toISOString().split("T")[0],
  });
  const [creatingEmployee, setCreatingEmployee] = useState(false);

  // Payroll Preview State
  const [payrollPreview, setPayrollPreview] = useState<{
    totalEmployees: number;
    totalWorkHours: number;
    totalAmount: number;
    breakdown: Array<{
      employeeId: string;
      employeeName: string;
      workHours: number;
      hourlyRate: number;
      amount: number;
    }>;
  } | null>(null);

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/finance-manager/employees?active=true&approved=true", {
        headers: {
          "x-user-id": user?._id || "",
          "x-user-role": user?.role || "",
        },
      });
      const data = await response.json();
      if (data.success) {
        setEmployees(data.data);
      }
    } catch (error) {
      toast.error("Failed to fetch employees");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchEmployees();
    }
  }, [user]);

  const initializeAttendance = () => {
    const records = new Map<string, AttendanceRecord>();
    employees.forEach((emp) => {
      const record: AttendanceRecord = {
        _id: `temp-${emp._id}`,
        employeeId: emp.employeeId || emp._id,
        employeeName: emp.name,
        date: selectedDate,
        status: "present",
        startTime: emp.availability?.startTime || "09:00",
        endTime: emp.availability?.endTime || "17:00",
        workHours: calculateWorkHours(
          emp.availability?.startTime || "09:00",
          emp.availability?.endTime || "17:00"
        ),
      };
      records.set(emp._id, record);
    });
    setAttendanceRecords(records);
    setHasChanges(false);
  };

  useEffect(() => {
    if (employees.length > 0) {
      initializeAttendance();
    }
  }, [employees, selectedDate]);

  const calculateWorkHours = (start: string, end: string) => {
    const [startH, startM] = start.split(":").map(Number);
    const [endH, endM] = end.split(":").map(Number);
    const hours = endH - startH + (endM - startM) / 60;
    return Math.max(0, hours);
  };

  const handleStatusChange = (
    employeeId: string,
    status: "present" | "absent" | "half_day"
  ) => {
    setAttendanceRecords((prev) => {
      const newRecords = new Map(prev);
      const record = newRecords.get(employeeId);
      if (record) {
        newRecords.set(employeeId, {
          ...record,
          status,
          workHours:
            status === "absent"
              ? 0
              : status === "half_day"
                ? record.workHours / 2
                : calculateWorkHours(record.startTime, record.endTime),
        });
      }
      setHasChanges(true);
      return newRecords;
    });
  };

  const handleTimeChange = (
    employeeId: string,
    field: "startTime" | "endTime",
    value: string
  ) => {
    setAttendanceRecords((prev) => {
      const newRecords = new Map(prev);
      const record = newRecords.get(employeeId);
      if (record) {
        const newRecord = { ...record, [field]: value };
        if (field === "endTime" && record.status === "present") {
          newRecord.workHours = calculateWorkHours(record.startTime, value);
        } else if (field === "startTime" && record.status === "present") {
          newRecord.workHours = calculateWorkHours(value, record.endTime);
        }
        newRecords.set(employeeId, newRecord);
      }
      setHasChanges(true);
      return newRecords;
    });
  };

  const handleGenerateDailyAttendance = () => {
    initializeAttendance();
    toast.success("Daily attendance generated for all employees");
  };

  const handlePrintForm = () => {
    window.print();
  };

  const handleGeneratePayrollClick = () => {
    setPayrollWarningOpen(true);
  };

  const handleConfirmPayroll = () => {
    setPayrollWarningOpen(false);
    generatePayrollPreview();
  };

  const generatePayrollPreview = () => {
    let totalWorkHours = 0;
    const hourlyRate = 10; // Default hourly rate
    const breakdown = Array.from(attendanceRecords.values()).map((record) => {
      const hours = record.workHours;
      totalWorkHours += hours;
      return {
        employeeId: record.employeeId,
        employeeName: record.employeeName,
        workHours: hours,
        hourlyRate,
        amount: hours * hourlyRate,
      };
    });

    setPayrollPreview({
      totalEmployees: breakdown.length,
      totalWorkHours,
      totalAmount: totalWorkHours * hourlyRate,
      breakdown,
    });
    setPayrollPreviewOpen(true);
  };

  const handleCreateEmployee = async () => {
    if (!newEmployee.name || !newEmployee.phone) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      setCreatingEmployee(true);
      const response = await fetch("/api/finance-manager/employees", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": user?._id || "",
          "x-user-role": user?.role || "",
        },
        body: JSON.stringify(newEmployee),
      });

      const data = await response.json();
      if (data.success) {
        toast.success("Employee created successfully");
        setCreateEmployeeOpen(false);
        setNewEmployee({
          name: "",
          email: "",
          phone: "",
          role: "staff",
          department: "",
          designation: "",
          password: "",
          joiningDate: new Date().toISOString().split("T")[0],
        });
        fetchEmployees();
      } else {
        toast.error(data.error || "Failed to create employee");
      }
    } catch (error) {
      toast.error("Failed to create employee");
    } finally {
      setCreatingEmployee(false);
    }
  };

  const formatTime = (time: string) => {
    return time || "-";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Attendance</h1>
          <p className="text-muted-foreground">
            Manage employee attendance and generate payroll
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => setCreateEmployeeOpen(true)}
            className="gap-2"
          >
            <UserPlus className="h-4 w-4" />
            New Employee
          </Button>
          <Button
            variant="outline"
            onClick={handleGenerateDailyAttendance}
            disabled={employees.length === 0}
            className="gap-2"
          >
            <Calendar className="h-4 w-4" />
            Generate Daily Attendance
          </Button>
          {hasChanges && (
            <Button variant="outline" onClick={handlePrintForm} className="gap-2">
              <Printer className="h-4 w-4" />
              Print Form
            </Button>
          )}
          <Button
            variant="default"
            onClick={handleGeneratePayrollClick}
            disabled={attendanceRecords.size === 0}
            className="gap-2"
          >
            <DollarSign className="h-4 w-4" />
            Generate Payroll
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{employees.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Present</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {Array.from(attendanceRecords.values()).filter(
                (r) => r.status === "present"
              ).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Absent</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {Array.from(attendanceRecords.values()).filter(
                (r) => r.status === "absent"
              ).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Half Day</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {Array.from(attendanceRecords.values()).filter(
                (r) => r.status === "half_day"
              ).length}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Attendance Records</span>
            <div className="flex items-center gap-2">
              <Label htmlFor="date">Date:</Label>
              <Input
                id="date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-auto"
              />
            </div>
          </CardTitle>
          <CardDescription>
            {attendanceRecords.size} employee records for {selectedDate}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin" />
            </div>
          ) : attendanceRecords.size === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No attendance records. Click "Generate Daily Attendance" to create records for all employees.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Start Time</TableHead>
                  <TableHead>End Time</TableHead>
                  <TableHead>Work Hours</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from(attendanceRecords.values()).map((record) => {
                  const emp = employees.find(
                    (e) => e.employeeId === record.employeeId || e._id === record._id?.replace("temp-", "")
                  );
                  return (
                    <TableRow key={record._id}>
                      <TableCell className="font-mono text-sm">
                        {record.employeeId || "-"}
                      </TableCell>
                      <TableCell className="font-medium">
                        {record.employeeName}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{emp?.role || "N/A"}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant={
                              record.status === "present"
                                ? "default"
                                : "outline"
                            }
                            className={
                              record.status === "present"
                                ? "bg-green-600 hover:bg-green-700"
                                : "text-green-600"
                            }
                            onClick={() =>
                              handleStatusChange(record._id, "present")
                            }
                          >
                            Present
                          </Button>
                          <Button
                            size="sm"
                            variant={
                              record.status === "absent" ? "default" : "outline"
                            }
                            className={
                              record.status === "absent"
                                ? "bg-red-600 hover:bg-red-700"
                                : "text-red-600"
                            }
                            onClick={() =>
                              handleStatusChange(record._id, "absent")
                            }
                          >
                            Absent
                          </Button>
                          <Button
                            size="sm"
                            variant={
                              record.status === "half_day"
                                ? "default"
                                : "outline"
                            }
                            className={
                              record.status === "half_day"
                                ? "bg-yellow-600 hover:bg-yellow-700"
                                : "text-yellow-600"
                            }
                            onClick={() =>
                              handleStatusChange(record._id, "half_day")
                            }
                          >
                            Half
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Input
                          type="time"
                          value={record.startTime}
                          onChange={(e) =>
                            handleTimeChange(record._id, "startTime", e.target.value)
                          }
                          className="w-28"
                          disabled={record.status === "absent"}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="time"
                          value={record.endTime}
                          onChange={(e) =>
                            handleTimeChange(record._id, "endTime", e.target.value)
                          }
                          className="w-28"
                          disabled={record.status === "absent"}
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        {record.workHours.toFixed(1)} hrs
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create Employee Dialog */}
      <Dialog open={createEmployeeOpen} onOpenChange={setCreateEmployeeOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Employee</DialogTitle>
            <DialogDescription>
              Add a new employee to the system. All fields marked with * are required.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">
                  Full Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  value={newEmployee.name}
                  onChange={(e) =>
                    setNewEmployee({ ...newEmployee, name: e.target.value })
                  }
                  placeholder="John Doe"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">
                  Email <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={newEmployee.email}
                  onChange={(e) =>
                    setNewEmployee({ ...newEmployee, email: e.target.value })
                  }
                  placeholder="john@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">
                  Phone <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="phone"
                  value={newEmployee.phone}
                  onChange={(e) =>
                    setNewEmployee({ ...newEmployee, phone: e.target.value })
                  }
                  placeholder="+1 234 567 8900"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">
                  Password <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={newEmployee.password}
                  onChange={(e) =>
                    setNewEmployee({ ...newEmployee, password: e.target.value })
                  }
                  placeholder="Minimum 6 characters"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <select
                  id="role"
                  value={newEmployee.role}
                  onChange={(e) =>
                    setNewEmployee({ ...newEmployee, role: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="staff">Staff</option>
                  <option value="nurse">Nurse</option>
                  <option value="receptionist">Receptionist</option>
                  <option value="pharmacist">Pharmacist</option>
                  <option value="lab_technician">Lab Technician</option>
                  <option value="radiologist">Radiologist</option>
                  <option value="admission">Admission Staff</option>
                  <option value="doctor">Doctor</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  value={newEmployee.department}
                  onChange={(e) =>
                    setNewEmployee({ ...newEmployee, department: e.target.value })
                  }
                  placeholder="e.g., Cardiology"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="designation">Designation</Label>
                <Input
                  id="designation"
                  value={newEmployee.designation}
                  onChange={(e) =>
                    setNewEmployee({
                      ...newEmployee,
                      designation: e.target.value,
                    })
                  }
                  placeholder="e.g., Senior Nurse"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="joiningDate">Joining Date</Label>
                <Input
                  id="joiningDate"
                  type="date"
                  value={newEmployee.joiningDate}
                  onChange={(e) =>
                    setNewEmployee({
                      ...newEmployee,
                      joiningDate: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="border-t pt-4">
              <h4 className="font-medium mb-3">Working Hours (Default)</h4>
              <div className="grid grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startTime">Start Time</Label>
                  <Input id="startTime" type="time" defaultValue="09:00" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime">End Time</Label>
                  <Input id="endTime" type="time" defaultValue="17:00" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="breakStart">Break Start</Label>
                  <Input id="breakStart" type="time" defaultValue="13:00" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="breakEnd">Break End</Label>
                  <Input id="breakEnd" type="time" defaultValue="14:00" />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCreateEmployeeOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCreateEmployee} disabled={creatingEmployee}>
              {creatingEmployee ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Employee"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payroll Warning Alert Dialog */}
      <AlertDialog open={payrollWarningOpen} onOpenChange={setPayrollWarningOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
              Confirm Payroll Generation
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to generate the payroll? This will calculate
              work hours and salaries for {attendanceRecords.size} employees
              based on today&apos;s attendance records. Please make sure you have
              reviewed and finalized the attendance before proceeding.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmPayroll}
              className="bg-primary hover:bg-primary/90"
            >
              Continue to Preview
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Payroll Preview Dialog */}
      <Dialog open={payrollPreviewOpen} onOpenChange={setPayrollPreviewOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Payroll Preview</DialogTitle>
            <DialogDescription>
              Review the payroll breakdown for {selectedDate}
            </DialogDescription>
          </DialogHeader>

          {payrollPreview && (
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-3 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold">
                      {payrollPreview.totalEmployees}
                    </div>
                    <p className="text-xs text-muted-foreground">Total Employees</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold">
                      {payrollPreview.totalWorkHours.toFixed(1)} hrs
                    </div>
                    <p className="text-xs text-muted-foreground">Total Work Hours</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-2xl font-bold text-green-600">
                      ${payrollPreview.totalAmount.toFixed(2)}
                    </div>
                    <p className="text-xs text-muted-foreground">Total Amount</p>
                  </CardContent>
                </Card>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Work Hours</TableHead>
                    <TableHead>Hourly Rate</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payrollPreview.breakdown.map((emp) => (
                    <TableRow key={emp.employeeId}>
                      <TableCell className="font-mono text-sm">
                        {emp.employeeId}
                      </TableCell>
                      <TableCell className="font-medium">
                        {emp.employeeName}
                      </TableCell>
                      <TableCell>{emp.workHours.toFixed(1)} hrs</TableCell>
                      <TableCell>${emp.hourlyRate.toFixed(2)}/hr</TableCell>
                      <TableCell className="text-right font-medium">
                        ${emp.amount.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPayrollPreviewOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}