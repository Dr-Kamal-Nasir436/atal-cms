// app/laboratory/templates/import/page.tsx

"use client";

import { useState } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Badge,
} from "@/components/ui/badge";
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
  Upload,
  AlertTriangle,
  Info,
  ArrowRight,
  RefreshCw,
  Database,
} from "lucide-react";
import { toast } from "sonner";

interface ImportReport {
  runId?: string;
  startedAt?: string;
  completedAt?: string;
  actorId?: string;
  tenantId?: string;
  dryRun?: boolean;
  rolledBack?: boolean;
  currencyNote?: string;
  templates: {
    total: number;
    imported: number;
    matched: number;
    updated: number;
    skipped: number;
    failed: number;
  };
  masterCatalog: {
    total: number;
    imported: number;
    matched: number;
    skipped: number;
    failed: number;
  };
  panels: {
    panelTemplates: number;
    componentsLinked: number;
  };
  records: Array<{
    status: string;
    templateCode?: string;
    testCode?: string;
    testName: string;
    reason: string;
    id?: string;
  }>;
  errors: string[];
}

export default function LabTemplatesImportPage() {
  const { accessToken, user } = useAuthStore();
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dryRun, setDryRun] = useState(false);
  const [filePath, setFilePath] = useState(
    "/Users/macbookk/Downloads/laboratory-templates-249-priced-tests-and-325-master-catalog.json",
  );

  const isAdmin = user?.role === "admin";

  const handleImport = async () => {
    if (!accessToken) {
      toast.error("Authentication required");
      return;
    }
    if (!isAdmin) {
      toast.error("Only administrators can import the laboratory catalog");
      return;
    }
    setImporting(true);
    setError(null);
    setReport(null);
    try {
      const response = await fetch("/api/laboratory/templates/import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          file: filePath || undefined,
          tenantId: "default",
          dryRun,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Import failed");
      }
      setReport(data.report);
      toast.success(
        `Import complete: ${data.report.templates.imported} templates imported, ${data.report.templates.matched} matched`,
      );
    } catch (err: any) {
      setError(err.message || "Import failed");
      toast.error(err.message || "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const statusBadge = (status: string) => {
    const variants: Record<string, string> = {
      imported: "bg-green-100 text-green-800",
      matched: "bg-blue-100 text-blue-800",
      updated: "bg-amber-100 text-amber-800",
      skipped: "bg-muted text-foreground",
      failed: "bg-destructive/10 text-destructive border border-destructive/20",
    };
    return (
      <Badge variant="outline" className={variants[status] || "bg-gray-100"}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <CardHeader>
            <CardTitle>Import Laboratory Catalog</CardTitle>
            <CardDescription>
              Import the 249 priced laboratory templates and the 325-test master
              catalog into the Laboratory module.
            </CardDescription>
          </CardHeader>
        </div>
        {!isAdmin && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Administrator required</AlertTitle>
            <AlertDescription>
              Only users with the admin role can run the catalog import.
            </AlertDescription>
          </Alert>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Import source</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <Label>JSON catalog file path</Label>
              <Input
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                placeholder="Path to the catalog JSON file"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Defaults to the downloaded laboratory catalog in
                ~/Downloads.
              </p>
            </div>
            <div className="flex items-end gap-2">
              <Button
                onClick={handleImport}
                disabled={importing || !isAdmin}
              >
                {importing ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Run Import
                  </>
                )}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setDryRun(!dryRun)}>
                {dryRun ? "Dry run: on" : "Dry run: off"}
              </Button>
            </div>
          </div>
          <div className="bg-amber-50 border border-amber-100 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Info className="h-4 w-4 text-amber-600 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-amber-800">
                  Safety guarantees
                </p>
                <ul className="text-amber-700 text-sm mt-1 space-y-1 list-disc list-inside">
                  <li>
                    Existing production records are never overwritten (matched =
                    skipped).
                  </li>
                  <li>
                    Duplicate test records are prevented by unique test code.
                  </li>
                  <li>
                    Currency is never auto-assigned (stays null until an admin
                    sets AFN).
                  </li>
                  <li>
                    On failure, only records inserted by this run are rolled
                    back.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Import error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {report && (
        <Card>
          <CardHeader>
            <CardTitle>Import report</CardTitle>
            <CardDescription>
              Run {report.runId}{" "}
              {report.dryRun ? " (dry run)" : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card>
                <CardContent>
                  <div className="text-xs text-muted-foreground">
                    Templates imported
                  </div>
                  <div className="text-2xl font-bold text-green-600">
                    {report.templates.imported}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <div className="text-xs text-muted-foreground">
                    Templates matched (existing)
                  </div>
                  <div className="text-2xl font-bold text-blue-600">
                    {report.templates.matched}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <div className="text-xs text-muted-foreground">
                    Skipped
                  </div>
                  <div className="text-2xl font-bold text-gray-600">
                    {report.templates.skipped}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <div className="text-xs text-muted-foreground">
                    Failed
                  </div>
                  <div className="text-2xl font-bold text-destructive">
                    {report.templates.failed}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
              <Card>
                <CardContent>
                  <div className="text-xs text-muted-foreground">
                    Master catalog entries
                  </div>
                  <div className="text-2xl font-bold">
                    {report.masterCatalog.imported}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {report.masterCatalog.matched} matched
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <div className="text-xs text-muted-foreground">
                    Panel templates
                  </div>
                  <div className="text-2xl font-bold text-purple-600">
                    {report.panels.panelTemplates}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {report.panels.componentsLinked} components linked
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <div className="text-xs text-muted-foreground">
                    Rolled back
                  </div>
                  <div className="text-2xl font-bold text-amber-600">
                    {report.rolledBack ? "Yes" : "No"}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent>
                  <div className="text-xs text-muted-foreground">
                    Timing
                  </div>
                  <div className="text-sm font-mono">
                    {report.startedAt} → {report.completedAt}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Database className="h-3 w-3" />
                <span>Currency:</span>{" "}
                <span className="font-mono text-xs bg-gray-100 p-1 rounded">
                  {report.currencyNote || "not set"}
                </span>
              </div>
              {report.errors && report.errors.length > 0 && (
                <div className="bg-red-50 border border-red-100 rounded p-3">
                  <AlertTitle className="text-sm text-red-800 flex items-center gap-2">
                    <AlertTriangle className="h-3 w-3" />
                    Messages
                  </AlertTitle>
                  <ul className="text-sm text-red-700 mt-1 space-y-1 list-disc list-inside">
                    {report.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Test name</TableHead>
                    <TableHead>Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(report.records?.slice(0, 50) || []).map((r) => (
                    <TableRow key={r.id || r.testName}>
                      <TableCell>{statusBadge(r.status)}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {r.templateCode || r.testCode || "-"}
                      </TableCell>
                      <TableCell className="text-sm">{r.testName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {r.reason}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {report.records && report.records.length > 50 && (
                <p className="text-xs text-muted-foreground mt-2">
                  Showing first 50 of {report.records.length} records
                </p>
              )}
            </div>
          </CardContent>
          <CardFooter>
            <Button
              onClick={() => {
                setReport(null);
                setError(null);
              }}
            >
              <ArrowRight className="h-4 w-4 mr-2" /> New import
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs font-medium text-muted-foreground mb-1">
      {children}
    </div>
  );
}
