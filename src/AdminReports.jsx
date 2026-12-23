import React, { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { THEME } from "./mh/theme";
import { T, COUNTRIES, localeFor } from "./mh/strings";

export default function AdminReports({ lang, orders, products, fmtPrice }) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filterCountry, setFilterCountry] = useState("all");
  const [filterRep, setFilterRep] = useState("all");

  const repsList = Array.from(
    new Set([
      ...products.map((p) => p.rep),
      ...orders.flatMap((o) => o.items.map((it) => it.rep)),
    ].filter(Boolean))
  );

  const dateFilteredOrders = orders.filter(
    (o) => (!dateFrom || o.date >= dateFrom) && (!dateTo || o.date <= dateTo)
  );

  const byCountry = COUNTRIES
    .filter((country) => filterCountry === "all" || country.id === filterCountry)
    .map((country) => {
      const countryOrders = dateFilteredOrders.filter((o) => o.country === country.id);
      let revenue = 0, profit = 0, units = 0, ordersCounted = 0;
      countryOrders.forEach((o) => {
        let counted = false;
        o.items.forEach((it) => {
          const p = products.find((pr) => pr.id === it.id);
          const rep = it.rep || (p ? p.rep : "");
          if (filterRep !== "all" && rep !== filterRep) return;
          const price = it.price != null ? it.price : p ? p.price : 0;
          const cost = it.cost != null ? it.cost : p ? p.cost || 0 : 0;
          revenue += price * it.qty;
          profit += (price - cost) * it.qty;
          units += it.qty;
          counted = true;
        });
        if (counted) ordersCounted += 1;
      });
      return { id: country.id, name: country[lang], revenue, profit, units, orders: ordersCounted };
    });

  const totals = byCountry.reduce(
    (acc, c) => ({
      revenue: acc.revenue + c.revenue,
      profit: acc.profit + c.profit,
      units: acc.units + c.units,
      orders: acc.orders + c.orders,
    }),
    { revenue: 0, profit: 0, units: 0, orders: 0 }
  );

  const chartData = byCountry.map((c) => ({ name: c.name, [T.revenue[lang]]: c.revenue, [T.profit[lang]]: c.profit }));

  const inputStyle = { background: THEME.bgSoft, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-center gap-3 mb-6">
        <div>
          <label className="text-[11px] block mb-1" style={{ color: THEME.ivoryDim }}>{T.dateFrom[lang]}</label>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-3 py-2 rounded-lg text-xs" style={inputStyle} />
        </div>
        <div>
          <label className="text-[11px] block mb-1" style={{ color: THEME.ivoryDim }}>{T.dateTo[lang]}</label>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-3 py-2 rounded-lg text-xs" style={inputStyle} />
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-2 mb-4">
        <button
          onClick={() => setFilterCountry("all")}
          className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
          style={{ borderColor: THEME.surfaceLine, background: filterCountry === "all" ? THEME.gold : "transparent", color: filterCountry === "all" ? "#FFFFFF" : THEME.ivoryDim }}
        >
          {T.allCountries[lang]}
        </button>
        {COUNTRIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setFilterCountry(c.id)}
            className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
            style={{ borderColor: THEME.surfaceLine, background: filterCountry === c.id ? THEME.gold : "transparent", color: filterCountry === c.id ? "#FFFFFF" : THEME.ivoryDim }}
          >
            {c[lang]}
          </button>
        ))}
      </div>

      {repsList.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          <button
            onClick={() => setFilterRep("all")}
            className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
            style={{ borderColor: THEME.surfaceLine, background: filterRep === "all" ? THEME.garnet : "transparent", color: filterRep === "all" ? "#FFFFFF" : THEME.ivoryDim }}
          >
            {T.allReps[lang]}
          </button>
          {repsList.map((r) => (
            <button
              key={r}
              onClick={() => setFilterRep(r)}
              className="px-4 py-1.5 rounded-lg text-xs tracking-wide uppercase border"
              style={{ borderColor: THEME.surfaceLine, background: filterRep === r ? THEME.garnet : "transparent", color: filterRep === r ? "#FFFFFF" : THEME.ivoryDim }}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        {[
          [T.revenue[lang], fmtPrice(totals.revenue)],
          [T.profit[lang], fmtPrice(totals.profit)],
          [T.ordersCount[lang], totals.orders],
          [T.unitsSold[lang], totals.units],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg p-4 text-center" style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}>
            <p className="text-xs" style={{ color: THEME.ivoryDim }}>{label}</p>
            <p className="text-lg mt-1" style={{ color: THEME.goldSoft, fontFamily: "'Cormorant Garamond', serif" }}>{value}</p>
          </div>
        ))}
      </div>

      <div className="mb-8" style={{ width: "100%", height: 260 }}>
        <ResponsiveContainer>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke={THEME.surfaceLine} />
            <XAxis dataKey="name" stroke={THEME.ivoryDim} fontSize={12} />
            <YAxis stroke={THEME.ivoryDim} fontSize={12} />
            <Tooltip contentStyle={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}`, color: THEME.ivory }} />
            <Legend wrapperStyle={{ fontSize: 12, color: THEME.ivoryDim }} />
            <Bar dataKey={T.revenue[lang]} fill={THEME.gold} />
            <Bar dataKey={T.profit[lang]} fill={THEME.garnet} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="text-xs uppercase tracking-widest mb-3" style={{ color: THEME.ivoryDim }}>{T.byCountry[lang]}</p>
      <div className="flex flex-col gap-3">
        {byCountry.map((c) => (
          <div key={c.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg p-4" style={{ background: THEME.surface, border: `1px solid ${THEME.surfaceLine}` }}>
            <span className="text-sm" style={{ color: THEME.ivory }}>{c.name}</span>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: THEME.ivoryDim }}>
              <span>{T.revenue[lang]}: <span style={{ color: THEME.goldSoft }}>{fmtPrice(c.revenue)}</span></span>
              <span>{T.profit[lang]}: <span style={{ color: THEME.goldSoft }}>{fmtPrice(c.profit)}</span></span>
              <span>{T.ordersCount[lang]}: {c.orders}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

