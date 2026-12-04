"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useI18n } from "@/contexts/language-context";
import { PermissionGuard } from "@/components/role-guard";
import { localName, localTitle } from "@/lib/local-name";
import { apiErrorText } from "@/lib/api-error";

type ClientDetail = {
  client: {
    id: string;
    name: string;
    nameAr: string;
    email: string;
    phone: string;
    address: string;
    isActive: boolean;
    cases: { id: string; caseNumber: string; title: string; titleAr: string; status: string }[];
  };
  files: { id: string; name: string }[];
};

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { lang, t } = useI18n();
  const [data, setData] = React.useState<ClientDetail | null>(null);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    setError("");
    void fetch(`/api/clients/${id}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) setError(apiErrorText(t, r.status, body, "errors.generic", lang));
        else setData(body);
      })
      .catch(() => setError(t("errors.network")));
  }, [id, t, lang]);

  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>;
  if (!data?.client) return <div className="text-muted-foreground">{t("common.loading")}</div>;

  const c = data.client;
  const primary = localName(c, lang);
  const other = lang === "ar" ? c.name : c.nameAr;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground"><bdi dir="auto">{primary}</bdi></h2>
        {other && other !== primary && (
          <p className="text-sm text-muted-foreground"><bdi dir="auto">{other}</bdi></p>
        )}
        <Badge className="mt-2">{c.isActive ? t("status.active") : t("status.inactive")}</Badge>
      </div>
      {(c.email || c.phone || c.address) && (
        <Card className="border-heritage-gold/20">
          <CardHeader>
            <CardTitle>{t("clients.contact")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {c.email && <div><bdi dir="ltr">{c.email}</bdi></div>}
            {c.phone && <div><bdi dir="ltr">{c.phone}</bdi></div>}
            {c.address && <div><bdi dir="auto">{c.address}</bdi></div>}
          </CardContent>
        </Card>
      )}
      <Tabs defaultValue="cases">
        <TabsList>
          <TabsTrigger value="cases">{t("nav.cases")}</TabsTrigger>
          {/* Client data boundary: documents are not uploaded here; the tab shows only files stored before. */}
          {data.files.length > 0 && <TabsTrigger value="files">{t("nav.files")}</TabsTrigger>}
        </TabsList>
        <TabsContent value="cases">
          {c.cases.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">{t("clients.noCases")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("cases.number")}</TableHead>
                  <TableHead>{t("cases.titleColumn")}</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.cases.map((cs) => (
                  <TableRow key={cs.id}>
                    <TableCell>
                      <Link className="text-heritage-gold" href={`/cases/${cs.id}`}>
                        <bdi dir="ltr">{cs.caseNumber}</bdi>
                      </Link>
                    </TableCell>
                    <TableCell><bdi dir="auto">{localTitle(cs, lang)}</bdi></TableCell>
                    <TableCell>{t("case.status." + cs.status)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>
        <TabsContent value="files">
          {data.files.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">{t("clients.noFiles")}</p>
          ) : (
            <Table>
              <TableBody>
                {data.files.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>
                      <a href={`/api/files/${f.id}/download`} className="text-heritage-gold">
                        <bdi dir="auto">{f.name}</bdi>
                      </a>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>
      </Tabs>
      <PermissionGuard permission="viewAuditLog">
        <p className="text-xs text-muted-foreground">{t("clients.auditHint")}</p>
      </PermissionGuard>
    </div>
  );
}
