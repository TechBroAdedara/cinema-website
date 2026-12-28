import { CartExperience } from "@/components/cart-experience";

export default async function CartPage({ searchParams }: {
  searchParams: Promise<{ step?: string }>;
}) {
  const { step } = await searchParams;
  return <CartExperience review={step === "review"} />;
}
