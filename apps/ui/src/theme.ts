import { createTheme, type MantineColorsTuple } from "@mantine/core";

// Calm palette: deep tide blue for actions, one warm lantern colour for light and focus. Ink is the text colour.
const tide: MantineColorsTuple = ["#e8f2f3", "#d3e5e8", "#a8cbd0", "#7bb0b8", "#5799a3", "#3f8793", "#2f7a86", "#1f5c6b", "#184b57", "#103a45"];
const lantern: MantineColorsTuple = ["#fff6e3", "#ffecc4", "#fbdb97", "#f7c870", "#f3ba58", "#f0b35a", "#d99a3e", "#b87b27", "#92601b", "#6c4510"];
const ink: MantineColorsTuple = ["#f3f7f7", "#e2eaec", "#c5d3d8", "#9fb3bb", "#728b97", "#4a5c6b", "#34495a", "#223a4d", "#12283a", "#0b1a27"];

export const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

export const theme = createTheme({
  primaryColor: "tide",
  primaryShade: 7,
  colors: { tide, lantern, ink },
  fontFamily: '"Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif',
  headings: { fontFamily: SERIF, fontWeight: "700" },
  defaultRadius: "md",
  black: "#12283a",
  fontSizes: { xs: "0.85rem", sm: "0.95rem", md: "1.05rem", lg: "1.2rem", xl: "1.4rem" },
  components: {
    Button: { defaultProps: { size: "md" } },
    TextInput: { defaultProps: { size: "md" } },
    Textarea: { defaultProps: { size: "md" } },
    PasswordInput: { defaultProps: { size: "md" } },
    Checkbox: { defaultProps: { size: "md" } },
  },
});
