/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IVariable } from '../variable.types';

/** The variables of the brief, section 5a. */
export const VARIABLES: IVariable[] = [
  { token: 'mood.mood_today', label: 'Mood today' },
  { token: 'weekly.mood_last_week', label: 'Mood last week' },
  { token: 'route.day', label: 'Day of the address' },
  { token: 'globals.greeting', label: 'Greeting' },
  { token: 'system.user_name', label: 'User name' },
];
