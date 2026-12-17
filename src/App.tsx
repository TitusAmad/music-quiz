import { BrowserRouter, Navigate, Route, Routes, Link } from "react-router-dom";

import RegisterPage from "./pages/RegisterPage";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";

import AuthLayout from "./components/auth/AuthLayout";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import SoloSetupPage from "./pages/SoloSetupPage";
import SoloPlayPage from "./pages/SoloPlayPage";
import MultiplayerSetupPage from "./pages/MultiplayerSetupPage";

import GameRoomHome from "./pages/GameRoomHome";
import GameRoomPage from "./pages/GameRoomPage";

function AuthCallbackPage() {
  return (
    <AuthLayout
      title="Confirmation reçue !"
      subtitle="Ton lien de confirmation a été traité."
    >
      <p className="text-gray-400 text-sm text-center">
        Tu peux maintenant accéder à ton compte.
      </p>

      <Link
        to="/login"
        className="block text-center bg-purple-600 hover:bg-purple-500 rounded-lg py-3 mt-6 font-semibold transition"
      >
        Continuer
      </Link>
    </AuthLayout>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Public routes */}
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />

        <Route path="/setup" element={<SoloSetupPage />} />

        <Route path="/solo/play" element={<SoloPlayPage />} />

        <Route path="/game-room" element={<GameRoomHome />} />

        <Route path="/game-room/:roomId" element={<GameRoomPage />} />

        <Route
          path="/game-room/:roomId/setup"
          element={<MultiplayerSetupPage />}
        />

        {/*
        <Route
          path="/game-room/:roomId/play"
          element={<MultiplayerPlayPage />}
        />
        */}

        {/* Protected routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
        </Route>

        {/* Unknown routes */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
