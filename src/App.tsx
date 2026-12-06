import { Navigate, Routes, Route, useLocation } from "react-router-dom";
import Layout from "@/layout"
import Home from "@/features/Home"
import ProductList from "@/features/product/ProductList";
import ProductFormPage from "@/features/product/ProductFormPage";
import Order from "@/features/order/Order";
import Login from "@/features/auth/Login";
import ResetPassword from "@/features/auth/ResetPassword";
import OrderConfirm from '@/features/order/OrderConfirm';
import User from "@/features/user/User";
import Chatbot from "./features/chatbot/Chatbot";
import { AiAnswer } from "./features/aiAnswer/AiAnswer";
import { Usage } from "./features/usage/Usage";
import { UsageGraph } from "./features/usage/UsageGraph";
import ChatAnalyticsPage from "./features/report/analytics";
import { LineChat } from "./features/LineChat/LineChat";
import { RichMenuSetting } from "./features/richMenu/RichMenuSetting";
import { OwnerRegister } from "./features/auth/register/OwnerRegister";
import { Bill } from "./features/bill/Bill";
import { AdminList } from "./features/adminList/AdminList";
import { OverallSetting } from "./features/setting/overallSetting/OverAllSetting";
import { SelectMenu } from "./features/setting/selectMenu/SelectMenu";
import { AiSetting } from "./features/setting/aiSetting/AiSetting";
import { Connection } from "./features/setting/connection/Connection";
import { ClearSession } from "./features/setting/clearSession/ClearSession";
import ProtectedRoute from "@/features/auth/components/ProtectedRoute";
import GuestRoute from "@/features/auth/components/GuestRoute";
import RoleRoute from "@/features/auth/components/RoleRoute";


import InternalCustomerChat from "./features/internalCustomerChat/InternalCustomerChat";

/** ลิงก์เดิม /chat/line ไปหน้า /inbox โดยคง query (เช่น conversationId) ไว้ */
function LegacyChatLineRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/inbox${search}`} replace />;
}

function App() {

  return (
    <Routes>
      {/* ---------- ต้อง login ก่อนถึงจะเห็นข้อมูลข้างในได้ ---------- */}
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />

          <Route path="/rich-menu/setting" element={<RichMenuSetting />} />

          <Route path="/order" element={<Order />} />
          <Route path="/order/confirm/:id" element={<OrderConfirm />} />

          <Route path="/users" element={<User />} />

          <Route path="/inbox" element={<LineChat />} />
          <Route path="/chat/line" element={<LegacyChatLineRedirect />} />

          <Route path="/ai-answer" element={<AiAnswer />} />

          <Route path="/ai-chat" element={<Chatbot />} />
          <Route path="/ai/internal-customer-chat" element={<InternalCustomerChat />} />

          <Route path="/usage/Graph" element={<UsageGraph />} />
          <Route element={<RoleRoute roles={["dev"]} />}>
            <Route path="/product" element={<ProductList />} />
            <Route path="/product/add" element={<ProductFormPage />} />
            <Route path="/product/:id/edit" element={<ProductFormPage />} />
            <Route path="/usage" element={<Usage />} />
            <Route path="/report/analytics" element={<Navigate to="/report/analytics/chat" replace />} />
            <Route path="/report/analytics/chat" element={<ChatAnalyticsPage />} />
            <Route path="/bill" element={<Bill />} />
          </Route>
          <Route path="/admin-list" element={<AdminList />} />
          <Route path="/setting/admin/over-all" element={<OverallSetting />} />
          <Route path="/setting/admin/select-menu" element={<SelectMenu />} />
          <Route path="/setting/admin/ai-setting" element={<AiSetting />} />
          <Route path="/setting/connection" element={<Connection />} />
          <Route path="/setting/clear-session" element={<ClearSession />} />
        </Route>
      </Route>

      {/* ---------- เข้าได้เฉพาะตอนยังไม่ login ---------- */}
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/owner-register" element={<OwnerRegister />} />
      </Route>

      {/* เปิดได้ทั้งสองสถานะ เผื่อกดมาจากลิงก์ในอีเมลตอน session เก่ายังค้างอยู่ */}
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
