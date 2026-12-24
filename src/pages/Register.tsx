import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { authApi } from "@/api/auth";
import { USER_ROLES } from "@/lib/roles";
import {
  defaultManagedSiteConfig,
  loadRegisterHeroConfig,
  type RegisterHeroConfig,
} from "@/lib/siteConfig";
import { isSafeImageUrl } from "@/lib/urlSafety";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  RotateCcw,
  User,
} from "lucide-react";

type RegisterFormValues = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
};

type TokenFormValues = {
  token: string;
};

const SIGNUP_TOKEN_LENGTH = 8;

const Register = () => {
  const { t, i18n } = useTranslation();
  const { resolvedTheme } = useTheme();
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [verificationType, setVerificationType] = useState<"signup" | "magiclink">("signup");
  const [registerHero, setRegisterHero] = useState<RegisterHeroConfig>(
    defaultManagedSiteConfig.registerHero,
  );
  const [isHeroLoading, setIsHeroLoading] = useState(true);
  const hasLoadedHeroRef = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    if (!hasLoadedHeroRef.current) {
      setIsHeroLoading(true);
    }
    loadRegisterHeroConfig(i18n.language)
      .then((config) => {
        if (isMounted) {
          setRegisterHero(config);
          hasLoadedHeroRef.current = true;
        }
      })
      .finally(() => {
        if (isMounted) setIsHeroLoading(false);
      });

    const handleConfigUpdate = (event: Event) => {
      const config = (event as CustomEvent).detail;
      if (config?.registerHero) setRegisterHero(config.registerHero);
    };

    window.addEventListener("managed-site-config-updated", handleConfigUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener("managed-site-config-updated", handleConfigUpdate);
    };
  }, [i18n.language]);

  const registerSchema = useMemo(
    () =>
      z.object({
        email: z
          .string()
          .regex(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9._-]+\.[a-zA-Z]{2,}$/, t("validation.emailInvalid")),
        password: z.string().min(6, t("validation.passwordMin")),
        firstName: z.string().min(2, t("validation.firstNameShort")),
        lastName: z.string().min(2, t("validation.lastNameShort")),
        phoneNumber: z.string().optional(),
      }),
    [t],
  );

  const tokenSchema = useMemo(
    () =>
      z.object({
        token: z
          .string()
          .trim()
          .regex(new RegExp(`^\\d{${SIGNUP_TOKEN_LENGTH}}$`), t("register.tokenInvalid")),
      }),
    [t],
  );

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: "",
      password: "",
      firstName: "",
      lastName: "",
      phoneNumber: "",
    },
  });

  const tokenForm = useForm<TokenFormValues>({
    resolver: zodResolver(tokenSchema),
    defaultValues: {
      token: "",
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setIsLoading(true);
    try {
      const response = await authApi.registerWithOtpEmail({
        email: values.email,
        password: values.password,
        firstName: values.firstName,
        lastName: values.lastName,
        phoneNumber: values.phoneNumber,
        language: i18n.resolvedLanguage || i18n.language,
      });

      setVerificationType(response.verificationType === "magiclink" ? "magiclink" : "signup");
      setPendingEmail(values.email);
      tokenForm.reset();
      toast.success(t("register.tokenSent"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("auth.systemConnectionError"));
    } finally {
      setIsLoading(false);
    }
  };

  const onVerifyToken = async ({ token }: TokenFormValues) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: pendingEmail,
        token,
        type: verificationType,
      });

      if (error) throw error;
      if (!data.session) throw new Error(t("register.missingSession"));

      toast.success(t("register.success"));
      navigate("/");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("auth.systemConnectionError"));
    } finally {
      setIsLoading(false);
    }
  };

  const onResendToken = async () => {
    setIsResending(true);
    try {
      const response = await authApi.resendSignupOtp({
        email: pendingEmail,
        language: i18n.resolvedLanguage || i18n.language,
      });

      setVerificationType(response.verificationType === "magiclink" ? "magiclink" : "signup");
      toast.success(t("register.tokenResent"));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("auth.systemConnectionError"));
    } finally {
      setIsResending(false);
    }
  };

  const resetTokenStep = () => {
    setPendingEmail("");
    tokenForm.reset();
  };

  if (isHeroLoading) {
    return (
      <main className="flex min-h-[calc(100dvh-4rem)] items-center justify-center bg-gradient-subtle">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </main>
    );
  }

  const heroColor = resolvedTheme === "dark" ? "#0F3EA3" : registerHero.backgroundColor;
  return (
    <main className="min-h-[calc(100dvh-4rem)] bg-gradient-subtle">
      <div className="container mx-auto flex min-h-[calc(100dvh-4rem)] items-center justify-center px-3 py-4 sm:px-4">
        <motion.div
          initial={{ opacity: 0.92, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="grid w-full max-w-5xl overflow-hidden rounded-xl border bg-white shadow-strong md:grid-cols-[0.78fr_1fr]"
        >
          <section
            className="hidden bg-secondary/70 bg-cover bg-center p-6 md:flex md:flex-col md:justify-between"
            style={{
              backgroundColor: heroColor,
              backgroundImage: isSafeImageUrl(registerHero.imageUrl)
                ? `linear-gradient(180deg, ${heroColor}e6, ${heroColor}f5), url(${registerHero.imageUrl})`
                : undefined,
              color: resolvedTheme === "dark" ? "white" : registerHero.textColor,
            }}
          >
            <div>
              <h1 className="text-3xl font-bold leading-tight">
                {registerHero.title || t("register.heroTitle")}
              </h1>
              <p className="mt-4 text-sm leading-6 opacity-80">
                {registerHero.description || t("register.heroDescription")}
              </p>
            </div>
            <div className="rounded-lg border border-white/20 bg-white/90 p-4 text-slate-900 shadow-soft backdrop-blur">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <GraduationCap className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                {registerHero.noteTitle || t("register.defaultRole")}
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {registerHero.noteText || t("register.recruiterHint")}
              </p>
            </div>
          </section>

          <Card className="border-0 shadow-none">
            <CardHeader className="space-y-1 px-5 pb-3 pt-5 sm:px-7">
              <div className="md:hidden">
                <Badge className="mb-2 bg-primary text-primary-foreground">
                  {t("register.badge")}
                </Badge>
              </div>
              <CardTitle className="text-2xl font-bold text-foreground">
                {pendingEmail ? t("register.verifyTitle") : registerHero.formTitle || t("register.title")}
              </CardTitle>
              <CardDescription>
                {pendingEmail
                  ? t("register.verifyDescription", { email: pendingEmail })
                  : registerHero.formDescription || t("register.description")}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5 pb-3 sm:px-7">
              {pendingEmail ? (
                <Form {...tokenForm}>
                  <form onSubmit={tokenForm.handleSubmit(onVerifyToken)} className="space-y-4">
                    <FormField
                      control={tokenForm.control}
                      name="token"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t("register.tokenLabel")}</FormLabel>
                          <FormControl>
                            <InputOTP
                              maxLength={SIGNUP_TOKEN_LENGTH}
                              value={field.value}
                              onChange={field.onChange}
                              disabled={isLoading}
                              containerClassName="justify-center"
                            >
                              <InputOTPGroup>
                                {Array.from({ length: SIGNUP_TOKEN_LENGTH }).map((_, index) => (
                                  <InputOTPSlot key={index} index={index} />
                                ))}
                              </InputOTPGroup>
                            </InputOTP>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button
                      type="submit"
                      variant="cta"
                      className="h-10 w-full"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="mr-2 h-4 w-4" />
                      )}
                      {t("register.verifySubmit")}
                    </Button>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 flex-1"
                        disabled={isLoading || isResending}
                        onClick={onResendToken}
                      >
                        {isResending ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <RotateCcw className="mr-2 h-4 w-4" />
                        )}
                        {t("register.resendToken")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-10 flex-1"
                        disabled={isLoading}
                        onClick={resetTokenStep}
                      >
                        {t("register.changeEmail")}
                      </Button>
                    </div>
                  </form>
                </Form>
              ) : (
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="lastName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{registerHero.lastNameLabel || t("profile.last_name")}</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                  placeholder={registerHero.lastNamePlaceholder || "Nguyen"}
                                  className="h-9 pl-10"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{registerHero.firstNameLabel || t("profile.first_name")}</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                  placeholder={registerHero.firstNamePlaceholder || "An"}
                                  className="h-9 pl-10"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={form.control}
                      name="email"
                        render={({ field }) => (
                        <FormItem>
                          <FormLabel>{registerHero.emailLabel || t("common.email")}</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                placeholder={
                                  registerHero.emailPlaceholder &&
                                  registerHero.emailPlaceholder.trim().toLowerCase() !== "ten@example.com"
                                    ? registerHero.emailPlaceholder
                                    : t("login.emailPlaceholder")
                                }
                                className="h-9 pl-10"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phoneNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{registerHero.phoneLabel || t("profile.phone")}</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                placeholder={registerHero.phonePlaceholder || "0901234567"}
                                className="h-9 pl-10"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{registerHero.passwordLabel || t("common.password")}</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                type={showPassword ? "text" : "password"}
                                placeholder={registerHero.passwordPlaceholder || t("register.passwordPlaceholder")}
                                className="h-9 pl-10 pr-10"
                                {...field}
                              />
                              <button
                                type="button"
                                aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-primary"
                                onClick={() => setShowPassword((current) => !current)}
                              >
                                {showPassword ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button
                      type="submit"
                      variant="cta"
                      className="h-10 w-full"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="mr-2 h-4 w-4" />
                      )}
                      {t("register.submit")}
                    </Button>
                  </form>
                </Form>
              )}
            </CardContent>
            <CardFooter className="flex justify-center border-t bg-secondary/40 px-5 py-3 sm:px-7">
              <p className="text-sm text-muted-foreground">
                {t("register.haveAccount")}{" "}
                <Link to="/login" className="font-medium text-primary hover:underline">
                  {t("register.login")}
                </Link>
              </p>
            </CardFooter>
          </Card>
        </motion.div>
      </div>
    </main>
  );
};

export default Register;
