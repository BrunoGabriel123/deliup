# ADR 001 — Monólito modular

A API e o worker compartilham domínio, banco e contratos, mas são processos diferentes. Serviços separados por contexto aumentariam o custo operacional antes de existir carga que justifique isso. A fronteira entre módulos é o diretório e o pacote de domínio, não a rede.
