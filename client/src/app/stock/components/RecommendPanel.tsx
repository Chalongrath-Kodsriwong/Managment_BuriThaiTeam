"use client";

/**
 * แนะนำซื้อคู่กัน — เลือกหมวดที่จะโชว์ในหน้าสินค้านี้ (ไม่ใส่ก็ได้)
 *
 * 1 แถว = 1 หมวด + ตัวกรองยี่ห้อ:
 *   - ทุกยี่ห้อ
 *   - ยี่ห้อเดียวกับสินค้านี้
 *   - เลือกยี่ห้อเอง
 * และติ๊ก "ซ่อน" สินค้าที่ไม่เข้ากันได้
 * สินค้าใหม่ที่เข้าเงื่อนไขจะขึ้นในหน้าเว็บเอง ไม่ต้องมาตั้งใหม่
 */

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoaderIcon, Plus, Trash2, ChevronUp, ChevronDown } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL;

type Mode = "all" | "same" | "pick";
type Rule = { category_id: number; brand_mode: Mode; brands: string[]; exclude_ids: number[]; featured_ids: number[] };
type Cat = { id_category: number; name: string | null };
type Prod = { id_products: number; name: string; brand: string | null; id_category: number };

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

export default function RecommendPanel({ productId }: { productId: string }) {
  const [loaded, setLoaded] = useState(false);
  const [cats, setCats] = useState<Cat[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);
  const [selfBrand, setSelfBrand] = useState("");
  const [rules, setRules] = useState<Rule[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const opts = { credentials: "include" as const };
    Promise.all([
      fetch(`${API}/products/${productId}/manage`, opts).then((r) => r.json()),
      fetch(`${API}/category?page=1&limit=1000`, opts).then((r) => r.json()),
      fetch(`${API}/products`, opts).then((r) => r.json()),
    ])
      .then(([p, c, list]) => {
        if (cancelled) return;
        setSelfBrand(p?.data?.brand ?? "");
        setRules(
          (p?.data?.recommendations ?? []).map((r: any) => ({
            category_id: r.category_id,
            brand_mode: r.brand_mode,
            brands: r.brands ?? [],
            exclude_ids: r.exclude_ids ?? [],
            featured_ids: r.featured_ids ?? [],
          }))
        );
        setCats(Array.isArray(c?.data?.data) ? c.data.data : []);
        const arr = list?.data?.products ?? list?.data ?? [];
        setProds(Array.isArray(arr) ? arr : []);
      })
      .catch(() => setMsg({ ok: false, text: "โหลดข้อมูลไม่สำเร็จ" }))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const self = Number(productId);
  const inCat = (catId: number) => prods.filter((p) => p.id_category === catId && p.id_products !== self);

  const brandsOf = (catId: number) => {
    const m = new Map<string, string>();
    inCat(catId).forEach((p) => p.brand && !m.has(norm(p.brand)) && m.set(norm(p.brand), p.brand));
    return [...m.values()];
  };

  // สินค้าที่จะโชว์จริงตามกฎ (ใช้ตรรกะเดียวกับหน้าเว็บ)
  const matches = (r: Rule) =>
    inCat(r.category_id).filter((p) => {
      if (r.brand_mode === "same") return norm(p.brand) === norm(selfBrand);
      if (r.brand_mode === "pick") return r.brands.some((b) => norm(b) === norm(p.brand));
      return true;
    });

  const update = (i: number, patch: Partial<Rule>) => {
    setRules((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    setDirty(true);
    setMsg(null);
  };
  const remove = (i: number) => {
    setRules((rs) => rs.filter((_, j) => j !== i));
    setDirty(true);
  };
  const move = (i: number, d: -1 | 1) => {
    setRules((rs) => {
      const n = [...rs];
      const j = i + d;
      if (j < 0 || j >= n.length) return rs;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
    setDirty(true);
  };

  const unusedCats = useMemo(
    () => cats.filter((c) => !rules.some((r) => r.category_id === c.id_category)),
    [cats, rules]
  );

  const add = () => {
    const first = unusedCats[0];
    if (!first) return;
    setRules((rs) => [...rs, { category_id: first.id_category, brand_mode: "all", brands: [], exclude_ids: [], featured_ids: [] }]);
    setDirty(true);
    setMsg(null);
  };

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${API}/products/${productId}/recommendations`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "บันทึกไม่สำเร็จ");
      setDirty(false);
      setMsg({ ok: true, text: "บันทึกแล้ว — หน้าเว็บเปลี่ยนทันที" });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "บันทึกไม่สำเร็จ" });
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return null;

  const modeBtn = (i: number, r: Rule, m: Mode, label: string) => (
    <button
      type="button"
      onClick={() => update(i, { brand_mode: m })}
      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
        r.brand_mode === m ? "border-slate-900 bg-slate-900 text-white" : "border-gray-300 bg-white text-gray-600 hover:border-gray-400"
      }`}
    >
      {label}
    </button>
  );

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="text-base">แนะนำซื้อคู่กัน</CardTitle>
        <p className="text-xs text-gray-500">
          เลือกหมวดที่จะโชว์ใต้สินค้านี้ในหน้าเว็บ แล้วกรองยี่ห้อให้ตรงกับที่ใช้ด้วยกันได้ — ไม่ใส่ก็ได้
          (ไม่ใส่ = ไม่โชว์แถบ) สินค้าใหม่ที่เข้าเงื่อนไขจะขึ้นเอง
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {rules.length === 0 && (
          <p className="rounded-lg border border-dashed border-gray-300 p-4 text-center text-sm text-gray-500">
            ยังไม่ได้แนะนำหมวดไหน
          </p>
        )}

        {rules.map((r, i) => {
          const brands = brandsOf(r.category_id);
          const shown = matches(r);
          const visible = shown.filter((p) => !r.exclude_ids.includes(p.id_products));
          return (
            <div key={i} className="rounded-lg border border-gray-200 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-gray-500">หมวด</span>
                <select
                  value={r.category_id}
                  onChange={(e) =>
                    update(i, { category_id: Number(e.target.value), brands: [], exclude_ids: [], featured_ids: [] })
                  }
                  className="h-9 rounded-md border border-gray-300 bg-white px-2 text-sm"
                >
                  {cats
                    .filter((c) => c.id_category === r.category_id || unusedCats.includes(c))
                    .map((c) => (
                      <option key={c.id_category} value={c.id_category}>
                        {c.name} ({inCat(c.id_category).length})
                      </option>
                    ))}
                </select>
                <div className="ml-auto flex items-center gap-1">
                  <button type="button" onClick={() => move(i, -1)} className="rounded p-1 text-gray-400 hover:bg-gray-100" title="เลื่อนขึ้น">
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} className="rounded p-1 text-gray-400 hover:bg-gray-100" title="เลื่อนลง">
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => remove(i)} className="rounded p-1 text-red-500 hover:bg-red-50" title="ลบหมวดนี้">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-gray-500">ยี่ห้อ</span>
                {modeBtn(i, r, "all", "ทุกยี่ห้อ")}
                {modeBtn(i, r, "same", `เดียวกับสินค้านี้${selfBrand ? ` (${selfBrand})` : ""}`)}
                {modeBtn(i, r, "pick", "เลือกเอง")}
              </div>

              {r.brand_mode === "pick" && (
                <div className="mt-2 flex flex-wrap gap-3 pl-1">
                  {brands.length === 0 && <span className="text-xs text-gray-400">หมวดนี้ยังไม่มีสินค้าที่ระบุยี่ห้อ</span>}
                  {brands.map((b) => (
                    <label key={b} className="flex items-center gap-1.5 text-sm">
                      <input
                        type="checkbox"
                        checked={r.brands.some((x) => norm(x) === norm(b))}
                        onChange={(e) =>
                          update(i, {
                            brands: e.target.checked
                              ? [...r.brands, b]
                              : r.brands.filter((x) => norm(x) !== norm(b)),
                          })
                        }
                      />
                      {b}
                    </label>
                  ))}
                </div>
              )}

              <div className="mt-3 rounded-md bg-gray-50 p-3">
                <p className="mb-2 text-xs font-semibold text-gray-600">
                  จะโชว์ {visible.length} ชิ้น — เอาติ๊กออกเพื่อซ่อนตัวที่ใช้ด้วยกันไม่ได้ · กด ☆ เพื่อตั้งเป็น "สินค้าแนะนำ"
                </p>
                {shown.length === 0 ? (
                  <p className="text-xs text-gray-400">ไม่มีสินค้าที่เข้าเงื่อนไข (หน้าเว็บจะไม่โชว์หมวดนี้)</p>
                ) : (
                  <div className="space-y-1">
                    {shown.map((p) => (
                      <div key={p.id_products} className="flex items-start gap-2 text-sm">
                        <label className="flex flex-1 items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={!r.exclude_ids.includes(p.id_products)}
                          onChange={(e) =>
                            update(i, {
                              exclude_ids: e.target.checked
                                ? r.exclude_ids.filter((x) => x !== p.id_products)
                                : [...r.exclude_ids, p.id_products],
                              featured_ids: e.target.checked
                                ? r.featured_ids
                                : r.featured_ids.filter((x) => x !== p.id_products),
                            })
                          }
                        />
                        <span className={r.exclude_ids.includes(p.id_products) ? "text-gray-400 line-through" : ""}>
                          {p.name}
                          {p.brand && <span className="ml-1 text-xs text-gray-400">· {p.brand}</span>}
                        </span>
                        </label>
                        {!r.exclude_ids.includes(p.id_products) && (
                          <button
                            type="button"
                            onClick={() =>
                              update(i, {
                                featured_ids: r.featured_ids.includes(p.id_products)
                                  ? r.featured_ids.filter((x) => x !== p.id_products)
                                  : [...r.featured_ids, p.id_products],
                              })
                            }
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold transition ${
                              r.featured_ids.includes(p.id_products)
                                ? "border-amber-400 bg-amber-400 text-slate-900"
                                : "border-gray-300 bg-white text-gray-500 hover:border-amber-400"
                            }`}
                            title="ตั้ง/ยกเลิก สินค้าแนะนำ"
                          >
                            {r.featured_ids.includes(p.id_products) ? "★ แนะนำ" : "☆ แนะนำ"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={add} disabled={unusedCats.length === 0}>
            <Plus className="h-4 w-4" /> เพิ่มหมวดแนะนำ
          </Button>
          <Button type="button" onClick={save} disabled={busy || !dirty}>
            {busy && <LoaderIcon className="h-4 w-4 animate-spin" />}
            บันทึกการแนะนำ
          </Button>
          {dirty && !busy && <span className="text-xs text-amber-600">ยังไม่ได้บันทึก</span>}
          {msg && <span className={`text-xs ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
