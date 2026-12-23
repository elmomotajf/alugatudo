import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "./index.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Link, RouterProvider, useRouteError } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ApiError } from "./lib/api";
import { Account } from "./pages/Account";
import { Auth } from "./pages/Auth";
import { Chat } from "./pages/Chat";
import { Favorites, MyListings } from "./pages/Mine";
import { Home } from "./pages/Home";
import { Cookies, Privacy, Safety, Terms } from "./pages/Legal";
import { HowItWorks } from "./pages/HowItWorks";
import { ListingForm } from "./pages/ListingForm";
import { ListingPage } from "./pages/ListingPage";
import { Moderation } from "./pages/Moderation";
import { ConfirmPage, ForgotPassword, NewPassword } from "./pages/Password";
import { Profile } from "./pages/Profile";
import { SearchPage } from "./pages/SearchPage";

const Message = ({ title, children }: { title: string; children: string }) => (
  <div className="mx-auto max-w-xl px-4 py-24 text-center">
    <h1 className="display text-4xl">{title}</h1>
    <p className="mt-3 text-muted">{children}</p>
    <Link to="/" className="btn-primary mt-6">Voltar ao início</Link>
  </div>
);
function Crash() {
  console.error(useRouteError());
  return <Message title="Algo quebrou nesta página">Recarregue para tentar de novo. Se continuar, volte ao início.</Message>;
}

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: (n, err) => n < 2 && !(err instanceof ApiError && err.status >= 400 && err.status < 500) } },
});
const router = createBrowserRouter([{
  element: <Layout />, errorElement: <Crash />,
  children: [
    { path: "/", element: <Home /> },
    { path: "/buscar", element: <SearchPage /> },
    { path: "/anuncio/:slug", element: <ListingPage /> },
    { path: "/anunciar", element: <ListingForm key="novo" /> },
    { path: "/anuncio/:slug/editar", element: <ListingForm key="editar" /> },
    { path: "/entrar", element: <Auth /> },
    { path: "/meus-anuncios", element: <MyListings /> },
    { path: "/favoritos", element: <Favorites /> },
    { path: "/conversas", element: <Chat /> },
    { path: "/conversas/:id", element: <Chat /> },
    { path: "/conta", element: <Account /> },
    { path: "/perfil/:id", element: <Profile /> },
    { path: "/recuperar-senha", element: <ForgotPassword /> },
    { path: "/confirmar-email", element: <ConfirmPage /> },
    { path: "/nova-senha", element: <NewPassword /> },
    { path: "/moderacao", element: <Moderation /> },
    { path: "/como-funciona", element: <HowItWorks /> },
    { path: "/termos", element: <Terms /> },
    { path: "/privacidade", element: <Privacy /> },
    { path: "/cookies", element: <Cookies /> },
    { path: "/seguranca", element: <Safety /> },
    { path: "*", element: <Message title="Página não encontrada">O endereço pode ter mudado ou o anúncio saiu do ar.</Message> },
  ],
}]);

createRoot(document.getElementById("root")!).render(
  <StrictMode><QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider></StrictMode>);
