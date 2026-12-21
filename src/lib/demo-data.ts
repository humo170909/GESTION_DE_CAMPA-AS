/** Datos de EJEMPLO para la fase sin base de datos. Se eliminan al conectar Supabase. */

export const DEMO_BUSINESS = {
  slug: "cafe-aurora",
  name: "Café Aurora",
  color: "#1b3a6b",
  stampsGoal: 8,
};

export const demoCustomers = [
  { id: "c1", name: "Lucía Fernández", phone: "+52 55 1234 5678", stamps: 6, visits: 14, last: "2026-12-18" },
  { id: "c2", name: "Mateo Ríos", phone: "+52 55 8765 4321", stamps: 3, visits: 5, last: "2026-12-15" },
  { id: "c3", name: "Valentina Cruz", phone: "+52 33 2468 1357", stamps: 8, visits: 22, last: "2026-12-19" },
  { id: "c4", name: "Diego Alarcón", phone: "+52 81 1122 3344", stamps: 1, visits: 1, last: "2026-12-10" },
];

export const demoRewards = [
  { id: "r1", name: "Café americano gratis", cost: 8, active: true },
  { id: "r2", name: "Pastel de la casa", cost: 12, active: true },
  { id: "r3", name: "Taza edición limitada", cost: 25, active: false },
];

export const demoBranches = [
  { id: "b1", name: "Centro", city: "Ciudad de México", staff: 3 },
  { id: "b2", name: "Polanco", city: "Ciudad de México", staff: 2 },
];

export const demoStaff = [
  { id: "s1", name: "Andrea Soto", role: "Administrador", branch: "Centro" },
  { id: "s2", name: "Luis Prieto", role: "Staff", branch: "Centro" },
  { id: "s3", name: "Camila Vega", role: "Staff", branch: "Polanco" },
];

export const demoTransactions = [
  { id: "t1", customer: "Valentina Cruz", type: "Sello", qty: "+1", when: "Hoy 10:42", by: "Luis Prieto" },
  { id: "t2", customer: "Lucía Fernández", type: "Sello", qty: "+1", when: "Hoy 09:15", by: "Camila Vega" },
  { id: "t3", customer: "Mateo Ríos", type: "Canje", qty: "-8", when: "Ayer 18:30", by: "Luis Prieto" },
];

export const demoBusinesses = [
  { id: "n1", name: "Café Aurora", plan: "Pro", status: "Activo", customers: 1240 },
  { id: "n2", name: "Barbería El Corte", plan: "Básico", status: "Activo", customers: 310 },
  { id: "n3", name: "Pizzería Nápoles", plan: "Pro", status: "Prueba", customers: 87 },
  { id: "n4", name: "Spa Lotus", plan: "Básico", status: "Suspendido", customers: 45 },
];

export const demoPlans = [
  { id: "p1", name: "Básico", price: "$19 / mes", limits: "1 sucursal · 500 clientes · 3 empleados" },
  { id: "p2", name: "Pro", price: "$49 / mes", limits: "5 sucursales · 5 000 clientes · 20 empleados · campañas" },
  { id: "p3", name: "Enterprise", price: "A medida", limits: "Ilimitado · soporte prioritario · Wallet" },
];
