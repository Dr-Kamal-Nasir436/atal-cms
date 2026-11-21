// app/pharmacy/appointments/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Calendar,
  Search,
  Plus,
  RotateCcw,
  XCircle,
  Clock,
  User,
  Stethoscope,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Sun,
  Filter,
  Eye,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { format, startOfDay, endOfDay, addDays, subDays, isSameDay, isBefore, isAfter } from "date-fns";
import { toast } from "sonner";

interface Appointment {
  _id: string;
  appointmentId: string;
  autoNumber: string;
  patient: {
    _id: string;
    name: string;
    phone: string;
    patientId: string;
  };
  doctor: {
    _id: string;
    name: string;
    specialization: string;
    department: string;
  };
  startTime: string;
  endTime: string;
  duration: number;
  appointmentType: string;
  status: string;
  reason: string;
  priority: string;
  date: string;
}

interface Patient {
  _id: string;
  name: string;
  phone: string;
  patientId: string;
}

interface Doctor {
  _id: string;
  name: string;
  specialization: string;
  department: string;
}

interface TimeSlot {
  startTime: Date;
  endTime: Date;
  formattedTime: string;
  autoNumber: string;
}

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-gray-100 text-gray-800",
  medium: "bg-blue-100 text-blue-800",
  high: "bg-orange-100 text-orange-800",
  emergency: "bg-red-100 text-red-800",
};

export default function PharmacyAppointments() {
  const router = useRouter();
  const { accessToken, user } = useAuthStore();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  // Dialog states
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showRescheduleDialog, setShowRescheduleDialog] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    patientId: "",
    newPatientName: "",
    newPatientPhone: "",
    newPatientAge: "30",
    newPatientSex: "male",
    doctorId: "",
    appointmentDate: format(new Date(), "yyyy-MM-dd"),
    appointmentTime: "",
    duration: 20,
    appointmentType: "consultation",
    reason: "",
    symptoms: "",
    priority: "medium",
    notes: "",
    useExistingPatient: true,
  });
  const [cancelReason, setCancelReason] = useState("");
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");

  const authHeaders = { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) };

  // Load doctors on mount
  useEffect(() => {
    if (accessToken) {
      loadDoctors();
    }
  }, [accessToken]);

  // Load appointments when date or filters change
  useEffect(() => {
    if (accessToken) {
      loadAppointments();
    }
  }, [accessToken, selectedDate, searchQuery, statusFilter, doctorFilter]);

  const loadDoctors = async () => {
    try {
      const res = await fetch("/api/doctors?active=true", { headers: authHeaders });
      const data = await res.json();
      if (data.success) {
        setDoctors(data.data.map((d: any) => ({
          _id: d._id,
          name: d.name,
          specialization: d.specialization || "General",
          department: d.department || "OPD",
        })));
      }
    } catch (e) {
      console.error("Failed to load doctors:", e);
    }
  };

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        date: format(selectedDate, "yyyy-MM-dd"),
        limit: "100",
      });
      if (searchQuery) params.set("search", searchQuery);
      if (statusFilter) params.set("status", statusFilter);
      if (doctorFilter) params.set("doctorId", doctorFilter);

      const res = await fetch(`/api/appointments?${params.toString()}`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) {
        setAppointments(data.data);
      } else {
        toast.error(data.error || "Failed to load appointments");
      }
    } catch (e) {
      toast.error("Failed to load appointments");
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableSlots = async (doctorId: string, date: Date) => {
    try {
      const params = new URLSearchParams({
        doctorId,
        date: format(date, "yyyy-MM-dd"),
        duration: String(formData.duration),
      });
      const res = await fetch(`/api/appointments/available-slots?${params.toString()}`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) {
        setAvailableSlots(data.data);
      }
    } catch (e) {
      console.error("Failed to load slots:", e);
    }
  };

  const handlePatientSearch = async (query: string) => {
    if (query.length < 2) return;
    try {
      const res = await fetch(`/api/patients/search?q=${encodeURIComponent(query)}`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) {
        setPatients(data.data);
      }
    } catch (e) {
      console.error("Patient search failed:", e);
    }
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.patientId && !formData.newPatientName) {
      toast.error("Please select a patient or enter new patient details");
      return;
    }
    if (!formData.doctorId || !formData.appointmentTime) {
      toast.error("Please select a doctor and time");
      return;
    }
    if (!formData.reason.trim()) {
      toast.error("Please enter appointment reason");
      return;
    }

    setCreating(true);
    try {
      const startTime = new Date(`${formData.appointmentDate}T${formData.appointmentTime}`);
      const endTime = new Date(startTime.getTime() + formData.duration * 60000);

      const payload = {
        patientId: formData.patientId || undefined,
        newPatient: !formData.useExistingPatient ? {
          name: formData.newPatientName,
          phone: formData.newPatientPhone,
          age: Number(formData.newPatientAge),
          sex: formData.newPatientSex,
        } : undefined,
        doctorId: formData.doctorId,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        duration: formData.duration,
        appointmentType: formData.appointmentType,
        reason: formData.reason.trim(),
        symptoms: formData.symptoms?.trim(),
        priority: formData.priority,
        notes: formData.notes?.trim(),
      };

      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Appointment created successfully");
        setShowCreateDialog(false);
        resetForm();
        loadAppointments();
      } else {
        if (res.status === 409 && data.data?._id) {
          setFormData((prev) => ({
            ...prev,
            useExistingPatient: true,
            patientId: data.data._id,
          }));
          setPatients((prev) =>
            prev.some((p) => p._id === data.data._id)
              ? prev
              : [data.data, ...prev],
          );
        }
        toast.error(data.error || "Failed to create appointment");
      }
    } catch (e) {
      toast.error("Failed to create appointment");
    } finally {
      setCreating(false);
    }
  };

  const handleCancelAppointment = async () => {
    if (!selectedAppointment || !cancelReason.trim()) return;

    try {
      const res = await fetch(`/api/appointments/${selectedAppointment._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ action: "cancel", reason: cancelReason.trim() }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Appointment cancelled");
        setShowCancelDialog(false);
        setCancelReason("");
        loadAppointments();
      } else {
        toast.error(data.error || "Failed to cancel appointment");
      }
    } catch (e) {
      toast.error("Failed to cancel appointment");
    }
  };

  const handleRescheduleAppointment = async () => {    if (!selectedAppointment || !rescheduleDate || !rescheduleTime) return;

    try {
      const newStartTime = new Date(`${rescheduleDate}T${rescheduleTime}`);
      const res = await fetch(`/api/appointments/${selectedAppointment._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          action: "reschedule",
          newStartTime: newStartTime.toISOString(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Appointment rescheduled");
        setShowRescheduleDialog(false);
        setRescheduleDate("");
        setRescheduleTime("");
        loadAppointments();
      } else {
        toast.error(data.error || "Failed to reschedule appointment");
      }
    } catch (e) {
      toast.error("Failed to reschedule appointment");
    }
  };

  const handleStatusChange = async (appointment: Appointment, status: string) => {
    try {
      const res = await fetch(`/api/appointments/${appointment._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ action: "status", status }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Appointment status updated");
        loadAppointments();
      } else {
        toast.error(data.error || "Failed to update status");
      }
    } catch (e) {
      toast.error("Failed to update status");
    }
  };

  const openCreateDialog = () => {
    resetForm();
    setShowCreateDialog(true);
  };

  const openCancelDialog = (apt: Appointment) => {
    setSelectedAppointment(apt);
    setShowCancelDialog(true);
  };

  const openRescheduleDialog = (apt: Appointment) => {
    setSelectedAppointment(apt);
    setRescheduleDate(format(new Date(apt.startTime), "yyyy-MM-dd"));
    setRescheduleTime(format(new Date(apt.startTime), "HH:mm"));
    loadAvailableSlots(apt.doctor._id, new Date(rescheduleDate));
    setShowRescheduleDialog(true);
  };

  const resetForm = () => {
    setFormData({
      patientId: "",
      newPatientName: "",
      newPatientPhone: "",
      newPatientAge: "30",
      newPatientSex: "male",
      doctorId: "",
      appointmentDate: format(new Date(), "yyyy-MM-dd"),
      appointmentTime: "",
      duration: 20,
      appointmentType: "consultation",
      reason: "",
      symptoms: "",
      priority: "medium",
      notes: "",
      useExistingPatient: true,
    });
    setPatients([]);
    setAvailableSlots([]);
    setSelectedSlot(null);
  };

  const navigateDate = (days: number) => {
    setSelectedDate(addDays(selectedDate, days));
  };

  const goToToday = () => {
    setSelectedDate(new Date());
  };

  const getPriorityBadge = (priority: string) => (
    <Badge className={PRIORITY_COLORS[priority] || "bg-gray-100 text-gray-800"} variant="outline">
      {priority.charAt(0).toUpperCase() + priority.slice(1)}
    </Badge>
  );

  if (user && !["admin", "pharmacist", "pharmacy_head", "receptionist", "doctor"].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        You do not have permission to access Appointments.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Calendar className="h-6 w-6" /> Doctor Appointments
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage patient appointments for doctors
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Button variant="outline" onClick={goToToday} size="sm">
            <Sun className="h-4 w-4 mr-2" /> Today
          </Button>
          <Button onClick={openCreateDialog} disabled={creating}>
            <Plus className="h-4 w-4 mr-2" /> New Appointment
          </Button>
        </div>
      </div>

      {/* Date Navigation & Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Date Navigation */}
            <div className="flex items-center gap-4">
              <Button variant="outline" size="icon" onClick={() => navigateDate(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 rounded-lg">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <span className="font-medium text-lg">
                  {format(selectedDate, "EEEE, MMMM d, yyyy")}
                </span>
                {isSameDay(selectedDate, new Date()) && (
                  <Badge variant="secondary" className="ml-2">Today</Badge>
                )}
              </div>
              <Button variant="outline" size="icon" onClick={() => navigateDate(1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search patient name, phone, or appointment ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Statuses</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="checked-in">Checked In</SelectItem>
                  <SelectItem value="in-progress">In Consultation</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="no-show">No Show</SelectItem>
                </SelectContent>
              </Select>
              <Select value={doctorFilter} onValueChange={setDoctorFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All Doctors" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Doctors</SelectItem>
                  {doctors.map((doc) => (
                    <SelectItem key={doc._id} value={doc._id}>
                      Dr. {doc.name} ({doc.specialization})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={loadAppointments} disabled={loading}>
                <Filter className="h-4 w-4 mr-2" /> Filter
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Appointments List */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : appointments.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg">No appointments for this date</p>
              <p className="text-sm">Click "New Appointment" to schedule one</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-24">Time</TableHead>
                    <TableHead>Patient</TableHead>
                    <TableHead className="w-48">Doctor</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead className="w-32">Priority</TableHead>
                    <TableHead className="w-36">Status</TableHead>
                    <TableHead className="w-48">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {appointments.map((apt) => (
                    <TableRow key={apt._id} className="hover:bg-muted/30">
                      <TableCell className="font-mono text-sm">
                        {format(new Date(apt.startTime), "HH:mm")} - {format(new Date(apt.endTime), "HH:mm")}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{apt.patient.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {apt.patient.phone} • {apt.patient.patientId}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Stethoscope className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <p className="font-medium">Dr. {apt.doctor.name}</p>
                            <p className="text-xs text-muted-foreground">{apt.doctor.specialization}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize">{apt.appointmentType}</TableCell>
                      <TableCell className="max-w-xs truncate">{apt.reason}</TableCell>
                      <TableCell>{getPriorityBadge(apt.priority)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Select
                            value={apt.status}
                            onValueChange={(value) => handleStatusChange(apt, value)}
                          >
                            <SelectTrigger className="h-8 w-[130px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="scheduled">Scheduled</SelectItem>
                              <SelectItem value="confirmed">Confirmed</SelectItem>
                              <SelectItem value="checked-in">Waiting</SelectItem>
                              <SelectItem value="in-progress">In Consultation</SelectItem>
                              <SelectItem value="completed">Completed</SelectItem>
                              <SelectItem value="no-show">No Show</SelectItem>
                              <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openRescheduleDialog(apt)}
                            disabled={["completed", "cancelled", "no-show"].includes(apt.status)}
                            title="Reschedule"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openCancelDialog(apt)}
                            disabled={["completed", "cancelled", "no-show"].includes(apt.status)}
                            title="Cancel"
                          >
                            <XCircle className="h-4 w-4 text-destructive" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => router.push(`/pharmacy/appointments/${apt._id}`)}
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Appointment Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Appointment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateAppointment}>
            <div className="space-y-4 py-4">
              {/* Patient Selection */}
              <div className="space-y-2">
                <Label className="font-medium">Patient</Label>
                <Select
                  value={formData.useExistingPatient ? "existing" : "new"}
                  onValueChange={(v) => setFormData(prev => ({ ...prev, useExistingPatient: v === "existing" }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select patient type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="existing">Existing Patient</SelectItem>
                    <SelectItem value="new">New Patient</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.useExistingPatient ? (
                <div className="space-y-2">
                  <Label>Search Existing Patient</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, phone, or patient ID..."
                      value={formData.patientId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData(prev => ({ ...prev, patientId: val }));
                        handlePatientSearch(val);
                      }}
                      className="pl-10"
                      list="patient-suggestions"
                    />
                    <datalist id="patient-suggestions">
                      {patients.map((p) => (
                        <option key={p._id} value={p._id} label={`${p.name} • ${p.phone} • ${p.patientId}`} />
                      ))}
                    </datalist>
                  </div>
                  {formData.patientId && !patients.find(p => p._id === formData.patientId) && (
                    <p className="text-sm text-destructive">Please select a valid patient from suggestions</p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Full Name *</Label>
                    <Input
                      value={formData.newPatientName}
                      onChange={(e) => setFormData(prev => ({ ...prev, newPatientName: e.target.value }))}
                      placeholder="Patient full name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Phone *</Label>
                    <Input
                      value={formData.newPatientPhone}
                      onChange={(e) => setFormData(prev => ({ ...prev, newPatientPhone: e.target.value }))}
                      placeholder="Phone number"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Age *</Label>
                    <Input
                      type="number"
                      min={0}
                      max={130}
                      value={formData.newPatientAge}
                      onChange={(e) => setFormData(prev => ({ ...prev, newPatientAge: e.target.value }))}
                      placeholder="Age"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sex *</Label>
                    <Select
                      value={formData.newPatientSex}
                      onValueChange={(v) => setFormData(prev => ({ ...prev, newPatientSex: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Doctor Selection */}
              <div className="space-y-2">
                <Label>Doctor *</Label>
                <Select
                  value={formData.doctorId}
                  onValueChange={(v) => {
                    setFormData(prev => ({ ...prev, doctorId: v, appointmentTime: "" }));
                    if (v) loadAvailableSlots(v, new Date(formData.appointmentDate));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a doctor" />
                  </SelectTrigger>
                  <SelectContent>
                    {doctors.map((doc) => (
                      <SelectItem key={doc._id} value={doc._id}>
                        Dr. {doc.name} ({doc.specialization})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Date & Time */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Date *</Label>
                  <Input
                    type="date"
                    value={formData.appointmentDate}
                    onChange={(e) => {
                      setFormData(prev => ({ ...prev, appointmentDate: e.target.value, appointmentTime: "" }));
                      if (formData.doctorId) loadAvailableSlots(formData.doctorId, new Date(e.target.value));
                    }}
                    min={format(new Date(), "yyyy-MM-dd")}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Time *</Label>
                  <Select
                    value={formData.appointmentTime}
                    onValueChange={(v) => setFormData(prev => ({ ...prev, appointmentTime: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select time" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSlots.map((slot) => (
                        <SelectItem key={slot.startTime.toISOString()} value={format(slot.startTime, "HH:mm")}>
                          {slot.formattedTime}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Duration (min)</Label>
                  <Select
                    value={String(formData.duration)}
                    onValueChange={(v) => {
                      const dur = parseInt(v);
                      setFormData(prev => ({ ...prev, duration: dur, appointmentTime: "" }));
                      if (formData.doctorId) loadAvailableSlots(formData.doctorId, new Date(formData.appointmentDate));
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15">15 minutes</SelectItem>
                      <SelectItem value="20">20 minutes</SelectItem>
                      <SelectItem value="30">30 minutes</SelectItem>
                      <SelectItem value="45">45 minutes</SelectItem>
                      <SelectItem value="60">60 minutes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Appointment Details */}
              <div className="space-y-2">
                <Label>Appointment Type</Label>
                <Select
                  value={formData.appointmentType}
                  onValueChange={(v) => setFormData(prev => ({ ...prev, appointmentType: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="consultation">Consultation</SelectItem>
                    <SelectItem value="followup">Follow-up</SelectItem>
                    <SelectItem value="checkup">Check-up</SelectItem>
                    <SelectItem value="procedure">Procedure</SelectItem>
                    <SelectItem value="emergency">Emergency</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Reason for Visit *</Label>
                <Input
                  value={formData.reason}
                  onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="e.g., Fever, cough, follow-up for diabetes..."
                />
              </div>

              <div className="space-y-2">
                <Label>Symptoms</Label>
                <Input
                  value={formData.symptoms}
                  onChange={(e) => setFormData(prev => ({ ...prev, symptoms: e.target.value }))}
                  placeholder="Additional symptoms (optional)"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select
                    value={formData.priority}
                    onValueChange={(v) => setFormData(prev => ({ ...prev, priority: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="emergency">Emergency</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Notes</Label>
                <Input
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Additional notes (optional)"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? "Creating..." : "Create Appointment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Appointment Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Appointment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p>Are you sure you want to cancel this appointment?</p>
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p><strong>Patient:</strong> {selectedAppointment?.patient.name}</p>
              <p><strong>Doctor:</strong> Dr. {selectedAppointment?.doctor.name}</p>
              <p><strong>Time:</strong> {format(new Date(selectedAppointment?.startTime || ""), "MMM d, yyyy HH:mm")}</p>
            </div>
            <div className="space-y-2">
              <Label>Cancellation Reason *</Label>
              <Input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Enter reason for cancellation..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowCancelDialog(false)}>
              Keep Appointment
            </Button>
            <Button variant="destructive" onClick={handleCancelAppointment} disabled={!cancelReason.trim()}>
              Cancel Appointment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reschedule Appointment Dialog */}
      <Dialog open={showRescheduleDialog} onOpenChange={setShowRescheduleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reschedule Appointment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p>Select new date and time for this appointment.</p>
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p><strong>Patient:</strong> {selectedAppointment?.patient.name}</p>
              <p><strong>Doctor:</strong> Dr. {selectedAppointment?.doctor.name}</p>
              <p><strong>Current:</strong> {format(new Date(selectedAppointment?.startTime || ""), "MMM d, yyyy HH:mm")}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>New Date *</Label>
                <Input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => {
                    setRescheduleDate(e.target.value);
                    setRescheduleTime("");
                    if (selectedAppointment) loadAvailableSlots(selectedAppointment.doctor._id, new Date(e.target.value));
                  }}
                  min={format(new Date(), "yyyy-MM-dd")}
                />
              </div>
              <div className="space-y-2">
                <Label>New Time *</Label>
                <Select
                  value={rescheduleTime}
                  onValueChange={(v) => setRescheduleTime(v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select time" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableSlots.map((slot) => (
                      <SelectItem key={slot.startTime.toISOString()} value={format(slot.startTime, "HH:mm")}>
                        {slot.formattedTime}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowRescheduleDialog(false)}>
              Keep Original Time
            </Button>
            <Button onClick={handleRescheduleAppointment} disabled={!rescheduleDate || !rescheduleTime}>
              Reschedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}