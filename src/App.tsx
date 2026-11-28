import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Control from './pages/Control'
import Budget from './pages/Budget'
import Debts from './pages/Debts'
import Goals from './pages/Goals'
import Investments from './pages/Investments'
import Insights from './pages/Insights'
import Settings from './pages/Settings'

export default function App() {
  const { session, loading } = useAuth()

  if (loading) return <div className="p-10 text-center text-slate-500">Carregando…</div>
  if (!session) return <Login />

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/controle" element={<Control />} />
        <Route path="/orcamento" element={<Budget />} />
        <Route path="/dividas" element={<Debts />} />
        <Route path="/metas" element={<Goals />} />
        <Route path="/investimentos" element={<Investments />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/configuracoes" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
