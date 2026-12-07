import type { NavItem } from "@deliup/utils";

export const gestorNav: NavItem[] = [
  { href: "/gestor/visao-geral", label: "Visão geral", permission: "reports.read" },
  { href: "/gestor/pedidos", label: "Pedidos", permission: "orders.read" },
  { href: "/gestor/cardapio", label: "Cardápio", permission: "catalog.write" },
  { href: "/gestor/produtos", label: "Produtos", permission: "catalog.write" },
  { href: "/gestor/categorias", label: "Categorias", permission: "catalog.write" },
  { href: "/gestor/cupons", label: "Cupons", permission: "coupons.write" },
  { href: "/gestor/horarios", label: "Horários", permission: "schedule.write" },
  { href: "/gestor/entregas", label: "Entregas", permission: "deliveries.assign" },
  { href: "/gestor/relatorios", label: "Relatórios", permission: "reports.read" },
  { href: "/gestor/equipe", label: "Equipe", permission: "team.manage" },
  { href: "/gestor/configuracoes", label: "Configurações", permission: "settings.write" },
];

export const courierNav: NavItem[] = [
  { href: "/entregador", label: "Início", permission: "deliveries.update" },
  { href: "/entregador/ofertas", label: "Ofertas", permission: "deliveries.offer" },
  { href: "/entregador/historico", label: "Histórico", permission: "deliveries.update" },
  { href: "/entregador/perfil", label: "Perfil", permission: "deliveries.update" },
];

export const adminNav: NavItem[] = [
  { href: "/admin", label: "Painel", permission: "platform.read" },
  { href: "/admin/restaurantes", label: "Restaurantes", permission: "restaurants.moderate" },
  { href: "/admin/usuarios", label: "Usuários", permission: "users.moderate" },
  { href: "/admin/planos", label: "Planos", permission: "platform.read" },
  { href: "/admin/pedidos", label: "Pedidos", permission: "platform.read" },
  { href: "/admin/auditoria", label: "Auditoria", permission: "audit.read" },
  { href: "/admin/suporte", label: "Suporte", permission: "platform.read" },
];
