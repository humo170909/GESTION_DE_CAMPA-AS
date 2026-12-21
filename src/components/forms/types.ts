export type FormState = { error?: string; ok?: string };

export type Field = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "number" | "select";
  placeholder?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
};
