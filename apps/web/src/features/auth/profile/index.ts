/**
 * Profile and settings feature barrel export (PRD Account > Profile).
 */

export { ProfileForm, type ProfileFormProps } from "./components/ProfileForm";
export {
  PreferencesForm,
  type PreferencesFormProps,
} from "./components/PreferencesForm";
export { AccountInfo, type AccountInfoProps } from "./components/AccountInfo";
export { DataExportSection } from "./components/DataExportSection";
export { DeleteAccountSection } from "./components/DeleteAccountSection";
export {
  GuestRegisterBanner,
  type GuestRegisterBannerProps,
} from "./components/GuestRegisterBanner";
export { GuestBannerSlot } from "./components/GuestBannerSlot";
export {
  useUpdateProfile,
  useExportProfileData,
  downloadJson,
} from "./hooks";
export type {
  ProfileDataExport,
  DisplayNameFormState,
  PreferencesFormState,
  AccountInfoItem,
} from "./types";
