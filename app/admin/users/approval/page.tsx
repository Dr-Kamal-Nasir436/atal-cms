// app/admin/users/approval/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertCircle,
  Plus,
  RefreshCw,
  UserPlus,
  Shield,
  Clock,
  Check,
  X,
  Mail,
  Phone,
  Building,
  User,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

interface AdminApprovalRequest {
  _id: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  requestedName: string;
  requestedEmail: string;
  requestedUsername: string;
  requestedPhone: string;
  requestedRole: string;
  requestedDepartment?: string;
  requestedDesignation?: string;
  requestedNotes?: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  approverId?: string;
  approverName?: string;
  approverEmail?: string;
  approvalReason?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  decisionAt?: string;
  linkedUserId?: string;
}

export default function AdminApprovalPage() {
  const router = useRouter();
  const { user, accessToken, isAuthenticated, isLoading: authLoading } =
    useAuthStore();
  const [requests, setRequests] = useState<AdminApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedRequest, setSelectedRequest] =
    useState<AdminApprovalRequest | null>(null);
  const [openForm, setOpenForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    username: "",
    phone: "",
    password: "",
    department: "",
    designation: "",
    notes: "",
  });

  useEffect(() => {
    if (
      !authLoading &&
      (!isAuthenticated || user?.role !== "admin")
    ) {
      router.push("/unauthorized");
    }
  }, [authLoading, isAuthenticated, user, router]);

  const loadRequests = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch("/api/admin/users/requests", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        credentials: "include",
      });

      if (response.status === 401) {
        setError("Session expired. Please login again.");
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to load admin requests");
      }

      const data = await response.json();
      setRequests(data.data || []);
    } catch (err) {
      console.error("Error loading admin requests:", err);
      setError(
        err instanceof Error ? err.message : "Failed to load admin requests",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.role === "admin") {
      loadRequests();
    }
  }, [isAuthenticated, user]);

  const handleRefresh = () => {
    loadRequests();
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError(null);

    try {
      const response = await fetch("/api/admin/users/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      if (response.status === 401) {
        setFormError("Session expired. Please login again.");
        setFormLoading(false);
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setFormError(data.error || "Failed to submit request");
        setFormLoading(false);
        return;
      }

      setOpenForm(false);
      setFormData({
        name: "",
        email: "",
        username: "",
        phone: "",
        password: "",
        department: "",
        designation: "",
        notes: "",
      });
      toast.success(
        data.message || "Admin creation request submitted successfully.",
      );
      handleRefresh();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to submit request",
      );
      setFormLoading(false);
    } finally {
      setFormLoading(false);
    }
  };

  const handleAction = async (
    action: "approve" | "reject",
    reason: string,
  ) => {
    if (!selectedRequest) return;
    setLoading(true);

    try {
      const response = await fetch(
        `/api/admin/users/requests/${selectedRequest._id}/${action}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          credentials: "include",
          body: JSON.stringify({ reason }),
        },
      );

      if (response.status === 401) {
        setError("Session expired. Please login again.");
        setLoading(false);
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        toast.error(data.error || `Failed to ${action} request`);
        setLoading(false);
        return;
      }

      toast.success(data.message || `Request ${action}ed successfully.`);
      setOpenDialog(false);
      setSelectedRequest(null);
      handleRefresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Failed to ${action} request`,
      );
    } finally {
      setLoading(false);
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="warning">Pending</Badge>;
      case "approved":
        return <Badge variant="default">Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive">Rejected</Badge>;
      case "cancelled":
        return <Badge variant="secondary">Cancelled</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (authLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-96" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-32" />
          </div>
          <Skeleton className="h-100 w-full" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== "admin") {
    return (
      <div className="container mx-auto py-8">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You need to be an administrator to access this page.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <div className="container mx-auto py-6 px-4">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-8">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 dark:bg-primary/20">
              <UserPlus className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                Admin Approval Requests
              </h1>
              <p className="text-muted-foreground">
                Review, approve, or reject requests to create new administrator accounts
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="bg-background">
              {requests.length} Total Requests
            </Badge>
            <Badge variant={pendingCount > 0 ? "warning" : "secondary"}>
              {pendingCount} Pending
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Dialog open={openForm} onOpenChange={setOpenForm}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2">
                <UserPlus className="h-4 w-4" />
                Request New Admin
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-xl">
                  Request New Admin Account
                </DialogTitle>
                <DialogDescription>
                  Submit a request to create a new administrator account. The request must be approved by another admin.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmitForm} className="space-y-4 pt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Full Name</label>
                    <Input
                      required
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      placeholder="e.g. John Doe"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Email</label>
                    <Input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      placeholder="e.g. john@clinic.com"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      Username (Employee ID)
                    </label>
                    <Input
                      required
                      value={formData.username}
                      onChange={(e) =>
                        setFormData({ ...formData, username: e.target.value })
                      }
                      placeholder="e.g. JD001"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Phone</label>
                    <Input
                      required
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
                      placeholder="e.g. +93 70 123 4567"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Password</label>
                  <Input
                    type="password"
                    required
                    minLength={8}
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    placeholder="••••••••"
                  />
                  <p className="text-xs text-muted-foreground">
                    Must contain uppercase, lowercase, number, and special character
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Department</label>
                    <Input
                      value={formData.department}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          department: e.target.value,
                        })
                      }
                      placeholder="e.g. Administration"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Designation</label>
                    <Input
                      value={formData.designation}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          designation: e.target.value,
                        })
                      }
                      placeholder="e.g. Clinic Administrator"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Notes</label>
                  <Textarea
                    value={formData.notes}
                    onChange={(e) =>
                      setFormData({ ...formData, notes: e.target.value })
                    }
                    placeholder="Additional notes for the approver"
                    rows={2}
                  />
                </div>
                {formError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}
                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpenForm(false)}
                    disabled={formLoading}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={formLoading}>
                    {formLoading ? "Submitting..." : "Submit Request"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Pending Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <Skeleton className="h-100 w-full" />
            </div>
          ) : requests.length === 0 ? (
            <div className="text-center py-12">
              <div className="p-4 rounded-lg bg-muted/50 dark:bg-muted/30 inline-block">
                <Clock className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="mt-4 text-lg font-medium">
                No requests found
              </h3>
              <p className="text-muted-foreground">
                There are no admin approval requests.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Requested By</TableHead>
                    <TableHead>Requested For</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Username</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests
                    .filter((r) => r.status === "pending")
                    .map((req) => (
                      <TableRow key={req._id}>
                        <TableCell className="font-medium">
                          {req.requesterName}
                          <br />
                          <span className="text-xs text-muted-foreground">
                            {req.requesterEmail}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {req.requestedName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {req.requestedRole}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          <Mail className="h-3.5 w-3.5 mr-1.5 inline" />
                          {req.requestedEmail}
                        </TableCell>
                        <TableCell className="text-sm font-mono">
                          {req.requestedUsername}
                        </TableCell>
                        <TableCell className="text-sm">
                          <Phone className="h-3.5 w-3.5 mr-1.5 inline" />
                          {req.requestedPhone}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {req.requestedDepartment || "—"}
                        </TableCell>
                        <TableCell className="text-sm">
                          {new Date(req.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell>{statusBadge(req.status)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedRequest(req);
                              setOpenDialog(true);
                            }}
                            className="gap-1"
                          >
                            <User className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            All Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <Skeleton className="h-100 w-full" />
            </div>
          ) : requests.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No requests found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Requested For</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Requested By</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Decision</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests
                    .filter((r) => r.status !== "pending")
                    .map((req) => (
                      <TableRow key={req._id}>
                        <TableCell className="font-medium">
                          {req.requestedName}
                        </TableCell>
                        <TableCell className="text-sm">
                          {req.requestedEmail}
                        </TableCell>
                        <TableCell className="text-sm">
                          {req.requesterName}
                        </TableCell>
                        <TableCell>{statusBadge(req.status)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {req.status === "approved"
                            ? req.approvalReason || "Approved"
                            : req.status === "rejected"
                              ? req.rejectionReason || "Rejected"
                              : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedRequest(req);
                              setOpenDialog(true);
                            }}
                            className="gap-1"
                          >
                            <User className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedRequest ? (
                <>
                  {selectedRequest.status === "pending"
                    ? "Review Request"
                    : "Request Details"}
                </>
              ) : (
                "Review Request"
              )}
            </DialogTitle>
            {selectedRequest && (
              <DialogDescription>
                <div className="space-y-2">
                  <div>
                    <span className="font-medium">Requested Name:</span>{" "}
                    {selectedRequest.requestedName}
                  </div>
                  <div>
                    <span className="font-medium">Email:</span>{" "}
                    {selectedRequest.requestedEmail}
                  </div>
                  <div>
                    <span className="font-medium">Username:</span>{" "}
                    {selectedRequest.requestedUsername}
                  </div>
                  <div>
                    <span className="font-medium">Phone:</span>{" "}
                    {selectedRequest.requestedPhone}
                  </div>
                  <div>
                    <span className="font-medium">Department:</span>{" "}
                    {selectedRequest.requestedDepartment || "—"}
                  </div>
                  <div>
                    <span className="font-medium">Designation:</span>{" "}
                    {selectedRequest.requestedDesignation || "—"}
                  </div>
                  {selectedRequest.requestedNotes && (
                    <div>
                      <span className="font-medium">Notes:</span>{" "}
                      {selectedRequest.requestedNotes}
                    </div>
                  )}
                  <div>
                    <span className="font-medium">Requested By:</span>{" "}
                    {selectedRequest.requesterName} (
                    {selectedRequest.requesterEmail})
                  </div>
                  <div>
                    <span className="font-medium">Created:</span>{" "}
                    {new Date(selectedRequest.createdAt).toLocaleString()}
                  </div>
                  {selectedRequest.status === "approved" && (
                    <div>
                      <span className="font-medium text-green-600 dark:text-green-400">
                        Approved by{" "}
                        {selectedRequest.approverName || "Admin"}
                      </span>
                    </div>
                  )}
                  {selectedRequest.status === "rejected" && (
                    <div>
                      <span className="font-medium text-red-600 dark:text-red-400">
                        Rejected by{" "}
                        {selectedRequest.approverName || "Admin"}
                      </span>
                    </div>
                  )}
                </div>
              </DialogDescription>
            )}
          </DialogHeader>
          {selectedRequest?.status === "pending" && (
            <div className="space-y-3 pt-4">
              <label className="text-sm font-medium">Approval Reason</label>
              <Textarea
                placeholder="Reason for approving this request..."
                rows={2}
                className="mb-2"
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpenDialog(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    handleAction("approve", "Approved via admin panel");
                  }}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  Approve
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
