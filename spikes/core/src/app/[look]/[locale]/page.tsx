import { VStack } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { Heading } from "@astryxdesign/core/Text";
import { getTranslations } from "next-intl/server";

export default async function Home() {
  const t = await getTranslations("home");
  return (
    <VStack gap={4}>
      <Heading level={1}>{t("title")}</Heading>
      <Link href="/dashboard">{t("dashboard")}</Link>
      <Link href="/kanban">{t("kanban")}</Link>
      <Link href="/themes">{t("themes")}</Link>
      <Link href="/playground">{t("playground")}</Link>
    </VStack>
  );
}
