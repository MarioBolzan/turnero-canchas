"use client";
import { Toaster as Sonner, type ToasterProps } from "sonner";

function Toaster(props: ToasterProps) {
  return <Sonner richColors position="top-center" className="toaster group" {...props} />;
}
export { Toaster };
