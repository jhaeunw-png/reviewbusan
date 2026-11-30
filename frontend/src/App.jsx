import { Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from './components/DashboardLayout';
import Home from './pages/Home';
import Diagnosis from './pages/Diagnosis';
import Types from './pages/Types';
import Candidates from './pages/Candidates';
import Policy from './pages/Policy';
import './App.css';

export default function App() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route index element={<Home />} />
        <Route path="overview" element={<Navigate to="/" replace />} />
        <Route path="diagnosis" element={<Diagnosis />} />
        <Route path="types" element={<Types />} />
        <Route path="candidates" element={<Candidates />} />
        <Route path="policy" element={<Policy />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
