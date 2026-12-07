import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { FarmProvider } from './context/FarmContext';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import MarketPrices from './pages/MarketPrices';
import TreatmentPlanner from './pages/TreatmentPlanner';
import Reports from './pages/Reports';
import AIChat from './pages/AIChat';
import Result from './pages/Result';
import FloatingAIChatbot from './components/FloatingAIChatbot';
import './App.css';

function App() {
  return (
    <LanguageProvider>
      <FarmProvider>
        <Router>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
            <Route path="/home" element={<Home />} />
            <Route path="/scan" element={<Home />} />
            <Route path="/market-prices" element={<MarketPrices />} />
            <Route path="/field-map" element={<Navigate to="/market-prices" replace />} />
            <Route path="/treatments" element={<TreatmentPlanner />} />
            <Route path="/drone-missions" element={<Navigate to="/treatments" replace />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/ai-chat" element={<AIChat />} />
            <Route path="/result" element={<Result />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <FloatingAIChatbot />
        </Router>
      </FarmProvider>
    </LanguageProvider>
  );
}

export default App;
