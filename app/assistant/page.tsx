import type { Metadata } from "next";
import AssistantPage from "../components/assistant-page";

export const metadata: Metadata = {
  title: "مساعد وثيقتي | الإجراءات الإدارية",
  description: "مساعد إرشادي لمساعدتك على فهم الوثائق والإجراءات الإدارية في المغرب.",
};

export default function Page() {
  return <AssistantPage />;
}
