export function themeBootstrap(defaultTheme: "light" | "system") {
  return `(function(){try{var m=document.cookie.match(/(?:^|; )deliup_theme=([^;]+)/);var t=m?decodeURIComponent(m[1]):"${defaultTheme}";if(t==="system"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.classList.toggle("dark", t==="dark")}catch(e){}})();`;
}
