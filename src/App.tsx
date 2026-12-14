import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { UserRole } from "./domain/models/Enums";
import { AuthProvider } from "./viewmodels/context/AuthContext";
import { TaskProvider } from "./viewmodels/context/TaskContext";
import { RoleGuard } from "./views/components/common/RoleGuard";
import { AppShell } from "./views/components/layout/AppShell";
import AdministrationPage from "./views/pages/AdministrationPage";
import BacklogPage from "./views/pages/BacklogPage";
import CalendarPage from "./views/pages/CalendarPage";
import DailyBoardPage from "./views/pages/DailyBoardPage";
import LoginPage from "./views/pages/LoginPage";
import NewTaskPage from "./views/pages/NewTaskPage";
import SignupPage from "./views/pages/SignupPage";
import TaskDetailsPage from "./views/pages/TaskDetailsPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          {/* zona autentificată: același TaskProvider pentru toate view-urile */}
          <Route
            element={
              <RoleGuard>
                <TaskProvider>
                  <AppShell />
                </TaskProvider>
              </RoleGuard>
            }
          >
            <Route index element={<Navigate to="/board" replace />} />
            <Route path="/board" element={<DailyBoardPage />} />
            <Route path="/backlog" element={<BacklogPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/tasks/new" element={<NewTaskPage />} />
            <Route path="/tasks/:id" element={<TaskDetailsPage />} />
            <Route
              path="/admin"
              element={
                <RoleGuard allow={[UserRole.ADMINISTRATOR]}>
                  <AdministrationPage />
                </RoleGuard>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
