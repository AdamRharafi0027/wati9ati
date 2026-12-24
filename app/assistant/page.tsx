import type { Metadata } from "next";
import AssistantPage from "../components/assistant-page";

export const metadata: Metadata = {
  title: "مساعد وثيقتي | الإجراءات الإدارية",
  description: "مساعد إرشادي لمساعدتك على فهم الوثائق والإجراءات الإدارية في المغرب.",
};

export default function Page() {
  return <AssistantPage />;
// return (
// 	<>
// 	<div className="flex flex-col items-center justify-center h-screen py-2">
// 		<h1 className="text-6xl font-bold text-red-500" >the ai assistance is not available now </h1>
// 	</div>
// 	</>
// )
}
