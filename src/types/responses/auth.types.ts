/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { type IBaseApiResponse } from "./common/response-envelope.types";
import type { ILoginUser, ILoginSuccessData as SharedLoginSuccessData } from '@tpfwb/shared';

/** The five fields `login.json` sends with the tokens (shared contract). */
export type { ILoginUser };
/** Alias kept for existing imports of the local login user shape. */
export type IUser = ILoginUser;

// Login Success
export type { ILoginSuccessData } from '@tpfwb/shared';
export type ILoginSuccessResponse = IBaseApiResponse<SharedLoginSuccessData>;

// 2FA Required
export interface ITwoFactorRequiredData {
    requires_2fa: boolean;
    id_users: number;
}
export type ITwoFactorRequiredResponse = IBaseApiResponse<ITwoFactorRequiredData>;

// 2FA Verify Success
export type ITwoFactorVerifySuccessData = SharedLoginSuccessData;
export type ITwoFactorVerifySuccessResponse = IBaseApiResponse<SharedLoginSuccessData>;

// Logout Success
export interface ILogoutSuccessData {
    message: string;
}
export type ILogoutSuccessResponse = IBaseApiResponse<ILogoutSuccessData>;

// Registration Success — the public /auth/register endpoint returns only a
// confirmation flag (the new account is blocked until the user validates their
// email), matching the backend `responses/auth/register` schema.
export interface IRegisterSuccessData {
    registered: boolean;
}
export type IRegisterSuccessResponse = IBaseApiResponse<IRegisterSuccessData>;

// Language Preference Update Success
export interface ILanguagePreferenceUpdateData {
    message: string;
    language_id: number;
    language_locale: string;
    language_name: string;
    access_token: string;
}
export type ILanguagePreferenceUpdateResponse = IBaseApiResponse<ILanguagePreferenceUpdateData>;
