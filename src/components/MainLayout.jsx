import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import TopBar from "./TopBar";
import Footer from "./Footer";
import FloatingAIAssistant from "./FloatingAIAssistant";

export default function MainLayout() {
  return (
    <>
      <TopBar />
      <Navbar />
      <div
        id="app-container"
        className="flex w-full min-w-0 flex-1 flex-col"
        style={{ minHeight: "calc(100dvh - 140px)" }}
      >
        <Outlet />
      </div>
      <Footer />
      <FloatingAIAssistant />
    </>
  );
}
