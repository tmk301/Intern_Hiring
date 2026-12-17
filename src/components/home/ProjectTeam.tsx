import { ArrowUpRight, Github } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const developers = [
  { name: "Trương Minh Khuê", username: "tmk301" },
  { name: "Nguyễn Tăng Trung", username: "genjuu0601" },
  { name: "Từ Bá Lộc", username: "Tuloc27062004" },
];

export const ProjectTeam = () => {
  const { t } = useTranslation();

  return (
    <div className="rounded-b-xl border-t border-primary/10 bg-primary/[0.03] p-5 md:p-6">
      <h3 className="mb-4 text-center text-xl font-semibold">{t("home.aboutTeamTitle")}</h3>
      <ul className="grid gap-4 md:grid-cols-3">
        {developers.map(({ name, username }) => {
          const profile = `https://github.com/${username}`;
          return (
            <li key={username}>
              <a
                href={profile}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full items-center gap-3 rounded-xl border bg-white p-4 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex-col md:text-center lg:flex-row lg:text-left"
              >
                <Avatar className="size-14 ring-1 ring-primary/10">
                  <AvatarImage src={`${profile}.png?size=160`} alt="" />
                  <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                    {name.split(" ").map((word) => word[0]).join("")}
                  </AvatarFallback>
                </Avatar>
                <span>
                  <span className="block font-semibold group-hover:text-primary">{name}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-sm text-primary md:justify-center lg:justify-start">
                    <Github className="size-4" aria-hidden="true" />
                    <span className="sr-only">GitHub</span>
                    @{username}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
