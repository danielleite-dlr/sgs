import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import HomePage from './pages/HomePage';
import NaoEncontrada from './pages/NaoEncontrada';

/**
 * Tabela de rotas do site. Hoje só a home; as páginas por segmento, por recurso,
 * planos e institucional entram nos planos 15-05 a 15-08.
 */
export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '*', element: <NaoEncontrada /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
