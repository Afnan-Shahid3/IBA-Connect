import { Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import Navbar from "./components/Navbar";
import CheckEmailPage from "./pages/CheckEmailPage";
import ConfirmEmailPage from "./pages/ConfirmEmailPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import ProfilePage from "./pages/ProfilePage";
import CreatePostingPage from "./pages/CreatePostingPage";
import ProtectedRoute from "./components/ProtectedRoute";
import BrowsePostingsPage from "./pages/BrowsePostingsPage";
import PostingDetailPage from "./pages/PostingDetailPage";
import AlumniOnly from "./components/AlumniOnly";
import MyPostingsPage from "./pages/MyPostingsPage";
import ManageApplicationsPage from "./pages/ManageApplicationsPage";
import MyApplicationsPage from "./pages/MyApplicationsPage";
import MyReviewsPage from "./pages/MyReviewsPage";
import WriteReviewPage from "./pages/WriteReviewPage";
import { ROLES } from "./auth/roles";

function HomePage() {
  const { user, logout } = useAuth();
  return (
    <div>
      <h1 className="bg-primary text-white p-4 rounded-card">Welcome, {user.name}</h1>
      <p>Role: {user.role}</p>
      <button onClick={logout}>Log out</button>
    </div>
  );
}

export default function App() {
  return (
    <>
    <Navbar/>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/check-email" element={<CheckEmailPage />} />
      <Route path="/confirm/:token" element={<ConfirmEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password/:uid/:token" element={<ResetPasswordPage />} />
      <Route
        path="/postings"
        element={
          <ProtectedRoute>
            <BrowsePostingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/applications"
        element={
          <ProtectedRoute>
            <MyApplicationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/postings/new"
        element={
          <ProtectedRoute role={ROLES.ALUMNI}>
            <CreatePostingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <HomePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/postings/:id/edit"
        element={
          <ProtectedRoute role={ROLES.ALUMNI}>
            <CreatePostingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/postings/:id"
        element={
          <ProtectedRoute>
            <PostingDetailPage />
          </ProtectedRoute>
        }
      />
            <Route
        path="/reviews/new"
        element={
          <ProtectedRoute>
            <WriteReviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reviews/mine"
        element={
          <ProtectedRoute>
            <MyReviewsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reviews/:id/edit"
        element={
          <ProtectedRoute>
            <WriteReviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/postings/new"
        element={
          <AlumniOnly>
            <CreatePostingPage />
          </AlumniOnly>
        }
      />
      <Route
        path="/postings/mine"
        element={
          <ProtectedRoute>
            <AlumniOnly>
              <MyPostingsPage />
            </AlumniOnly>
          </ProtectedRoute>
        }
      />
      <Route
        path="/applications/manage"
        element={
          <ProtectedRoute>
            <AlumniOnly>
              <ManageApplicationsPage />
            </AlumniOnly>
          </ProtectedRoute>
        }
      />
    </Routes>
    </>
  );
}