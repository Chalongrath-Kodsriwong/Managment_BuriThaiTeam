"use client";

/**
 * ตั้งค่า "การ์ดส่ง" ของ Processor
 *
 * - มีการ์ดส่งในตัว / All in one → หน้าเว็บไม่โชว์อะไรเพิ่ม
 * - ไม่มีการ์ดส่ง ต้องซื้อเพิ่ม → หน้าเว็บโชว์กล่องเหลือง "เครื่องนี้ต้องใช้การ์ดส่งเพิ่ม" ใต้ราคา
 *   กดแล้วเลื่อนไปที่กรอบ "แนะนำซื้อคู่กัน" (ต้องตั้งหมวดแนะนำไว้ด้วย ไม่งั้นกล่องไม่โชว์)
 *
 * บันทึกทันทีที่กด ไม่ต้องกด Save ของฟอร์มหลัก
 */

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoaderIcon } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL;

export default function SenderCardPanel({ productId }: { productId: string }) {
  const [loaded, setLoaded] = useState(false);
  const [isProcessor, setIsProcessor] = useState(false);
  const [needs, setNeeds] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API}/products/${productId}/manage`, { credentials: "include" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        const p = json?.data;
        setIsProcessor(/processor/i.test(p?.category?.name ?? ""));
        setNeeds(p?.needs_sender_card === true);
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const save = async (next: boolean) => {
    if (busy || next === needs) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${API}/products/${productId}/sender-card`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ needs_sender_card: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "บันทึกไม่สำเร็จ");
      setNeeds(json.data.needs_sender_card === true);
      setMsg({ ok: true, text: "บันทึกแล้ว — หน้าเว็บเปลี่ยนทันที" });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "บันทึกไม่สำเร็จ" });
    } finally {
      setBusy(false);
    }
  };

  // แสดงเฉพาะสินค้าหมวด Processor — ถ้าตั้งไว้แล้วแต่ย้ายหมวดออกไป ก็ยังโชว์ให้ปิดได้
  if (!loaded || (!isProcessor && !needs)) return null;

  const option = (value: boolean, title: string, desc: string) => {
    const on = needs === value;
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => save(value)}
        className={`flex-1 rounded-lg border-2 p-3 text-left transition ${
          on ? "border-amber-400 bg-amber-50" : "border-gray-200 bg-white hover:border-gray-300"
        } ${busy ? "opacity-60" : ""}`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${
              on ? "border-amber-500" : "border-gray-300"
            }`}
          >
            {on && <span className="h-2 w-2 rounded-full bg-amber-500" />}
          </span>
          <span className="text-sm font-semibold text-gray-900">{title}</span>
        </div>
        <p className="mt-1 pl-6 text-xs text-gray-500">{desc}</p>
      </button>
    );
  };

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          การ์ดส่ง (Sender card)
          {busy && <LoaderIcon className="h-4 w-4 animate-spin text-gray-400" />}
        </CardTitle>
        <p className="text-xs text-gray-500">
          เลือกว่า Processor ตัวนี้มีการ์ดส่งในตัวหรือไม่ — บันทึกทันทีที่กด
        </p>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3 sm:flex-row">
          {option(false, "มีการ์ดส่งในตัว / All in one", "หน้าเว็บไม่โชว์กล่องเตือนใต้ราคา")}
          {option(
            true,
            "ไม่มีการ์ดส่ง — ต้องซื้อเพิ่ม",
            "หน้าเว็บโชว์กล่อง “ต้องใช้การ์ดส่งเพิ่ม” ใต้ราคา กดแล้วเลื่อนไปที่ “แนะนำซื้อคู่กัน” (ตั้งหมวดแนะนำด้านล่างด้วย)"
          )}
        </div>
        {msg && (
          <p className={`mt-3 text-xs ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>
        )}
      </CardContent>
    </Card>
  );
}
