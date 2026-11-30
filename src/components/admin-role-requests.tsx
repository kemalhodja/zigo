"use client";

import { AlertCircle, Check, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";

import { AdminSubmitterProfileCard } from "@/components/admin-submitter-profile-card";
import { createClient } from "@/lib/supabase/client";

type RoleRequest = {
  id: string;
  user_id: string;
  old_role: string;
  requested_role: string;
  requested_organization_type: string | null;
  fee_amount: number;
  status: "pending" | "paid" | "approved" | "rejected";
  created_at: string;
  users: {
    id?: string;
    full_name: string;
    email: string;
    role?: string;
    avatar_url?: string | null;
    city?: string | null;
    is_verified?: boolean | null;
    is_premium?: boolean | null;
  };
};

export function AdminRoleRequests() {
  const [requests, setRequests] = useState<RoleRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const supabase = createClient();

  const fetchRequests = async () => {
    setLoading(true);
    const { data, error } = await (supabase as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          order: (col: string, opts: { ascending: boolean }) => {
            limit: (count: number) => Promise<{ data: unknown[] | null; error: Error | null }>;
          };
        };
      };
    })
      .from("role_change_requests")
      .select("*, users(id, full_name, email, role, avatar_url, city, is_verified, is_premium)")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      toast.error("Rol istekleri yüklenirken hata oluştu");
    } else {
      setRequests((data as unknown as RoleRequest[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleApprove = async (id: string) => {
    setActionLoading(id);
    try {
      const rpcCaller = supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ error: Error | null }>;
      const { error } = await rpcCaller("approve_role_change_request", { request_id: id });
      if (error) throw error;
      toast.success("Rol yükseltme işlemi onaylandı!");
      await fetchRequests();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Onaylanırken hata oluştu.";
      toast.error(message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (id: string) => {
    setActionLoading(id);
    try {
      const rpcCaller = supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ error: Error | null }>;
      const { error } = await rpcCaller("reject_role_change_request", {
        request_id: id,
        note: "Yönetici tarafından reddedildi.",
      });
      if (error) throw error;
      toast.success("Rol yükseltme talebi reddedildi.");
      await fetchRequests();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Reddedilirken hata oluştu.";
      toast.error(message);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-slate-400" />
        <p className="mt-2 text-sm font-bold text-slate-500">Bekleyen rol yükseltme talebi yok.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {requests.map((req) => (
        <div className="space-y-3 rounded-xl border border-slate-100 bg-white p-4 shadow-sm" key={req.id}>
          <AdminSubmitterProfileCard
            avatarUrl={req.users?.avatar_url}
            city={req.users?.city}
            email={req.users?.email}
            fullName={req.users?.full_name ?? "Kullanıcı"}
            isPremium={req.users?.is_premium}
            isVerified={req.users?.is_verified}
            role={req.users?.role ?? req.old_role}
            userId={req.user_id}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm">
                <span className="rounded bg-slate-100 px-2 py-0.5 font-bold text-slate-600">
                  {req.old_role}
                </span>
                <span className="text-slate-400">→</span>
                <span className="rounded bg-violet-100 px-2 py-0.5 font-bold text-violet-700">
                  {req.requested_role} {req.requested_organization_type ? `(${req.requested_organization_type})` : ""}
                </span>
              </div>
              <p className="mt-2 text-xs font-bold text-slate-400">
                Ücret: {req.fee_amount} TL • Durum: {req.status.toUpperCase()}
              </p>
            </div>
            
            <div className="flex items-center justify-end gap-2">
              {(req.status === "pending" || req.status === "paid") && (
                <>
                  <button
                    className="flex items-center gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs font-black text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                    disabled={actionLoading === req.id}
                    onClick={() => handleReject(req.id)}
                    type="button"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reddet
                  </button>
                  <button
                    className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-black text-white hover:bg-emerald-600 disabled:opacity-50"
                    disabled={actionLoading === req.id || req.status !== "paid"}
                    onClick={() => handleApprove(req.id)}
                    title={req.status !== "paid" ? "Ödeme henüz tamamlanmadı" : undefined}
                    type="button"
                  >
                    {actionLoading === req.id ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    {req.status === "paid" ? "Onayla" : "Ödeme Bekliyor"}
                  </button>
                </>
              )}
              {req.status === "approved" && (
                <span className="flex items-center gap-1 text-sm font-bold text-emerald-600">
                  <Check className="h-4 w-4" /> Onaylandı
                </span>
              )}
              {req.status === "rejected" && (
                <span className="flex items-center gap-1 text-sm font-bold text-rose-600">
                  <X className="h-4 w-4" /> Reddedildi
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
