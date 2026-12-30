/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState, useEffect } from 'react';
import { BlockUserModal } from '../users-list/BlockUserModal';
import { ImportUsersCsvModal } from '../users-list/ImportUsersCsvModal';
import { displayNameOf } from '../users-list/userLabels';
import { useRouter } from 'next/navigation';
import { UsersList } from '../users-list/UsersList';
import { UserFormModal } from '../user-form-modal/UserFormModal';
import { DeleteUserModal } from '../delete-user-modal/DeleteUserModal';
import { CleanUserDataModal } from '../clean-user-data-modal/CleanUserDataModal';
import {
  useDeleteUser,
  useToggleUserBlock,
  useSendActivationMail,
  useImpersonateUser,
  useImportUsersCsv,
  useCleanUserData
} from '../../../../../hooks/useUsers';
import type { IUserBasic, IUsersImportResult } from '../../../../../types/responses/admin/users.types';
import { useAuth } from '../../../../../hooks/useAuth';
import { ROUTES } from '../../../../../config/routes.config';
import {
  useCanReadUsers,
  useCanCreateUsers,
  useCanUpdateUsers,
  useCanDeleteUsers,
  useCanBlockUsers,
  useCanImpersonateUsers
} from '../../../../../hooks/usePermissionChecks';
import { Alert, Box } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';

export function UsersPage() {
  const { isLoading } = useAuth();
  const router = useRouter();

  // Check permissions
  const canReadUsers = useCanReadUsers();
  const canCreateUsers = useCanCreateUsers();
  const canUpdateUsers = useCanUpdateUsers();
  const canDeleteUsers = useCanDeleteUsers();
  const canBlockUsers = useCanBlockUsers();
  const canImpersonateUsers = useCanImpersonateUsers();

  // Always call hooks at the top, before any conditional returns
  // Mutations
  const deleteUserMutation = useDeleteUser();
  const toggleBlockMutation = useToggleUserBlock();
  const sendActivationMailMutation = useSendActivationMail();
  const impersonateUserMutation = useImpersonateUser();
  const cleanUserDataMutation = useCleanUserData();
  const importCsvMutation = useImportUsersCsv();

  const [userToBlock, setUserToBlock] = useState<IUserBasic | null>(null);
  /** `result` holds the rows of the last file that failed; the dialog stays open and lists them (D424). */
  const [importModal, setImportModal] = useState<{ opened: boolean; result: IUsersImportResult | null }>({
    opened: false,
    result: null,
  });

  const [userFormModal, setUserFormModal] = useState<{
    opened: boolean;
    mode: 'create' | 'edit';
    userId?: number;
  }>({
    opened: false,
    mode: 'create',
    userId: undefined,
  });

  const [deleteModal, setDeleteModal] = useState<{
    opened: boolean;
    userId?: number;
    userEmail?: string;
  }>({
    opened: false,
    userId: undefined,
    userEmail: undefined,
  });

  const [cleanDataModal, setCleanDataModal] = useState<{
    opened: boolean;
    userId?: number;
    userEmail?: string;
  }>({
    opened: false,
    userId: undefined,
    userEmail: undefined,
  });

  // Redirect if no read permission
  useEffect(() => {
    if (!isLoading && !canReadUsers) {
      router.push(ROUTES.NO_ACCESS);
    }
  }, [canReadUsers, isLoading, router]);

  // Show loading while checking permissions
  if (isLoading) {
    return null;
  }

  // Show access denied if no read permission
  if (!canReadUsers) {
    return (
      <Box>
        <Alert
          variant="light"
          color="red"
          title="Access Denied"
          icon={<IconAlertCircle />}
        >
          You don&apos;t have permission to view users.
        </Alert>
      </Box>
    );
  }

  // Handle create user
  const handleCreateUser = () => {
    setUserFormModal({
      opened: true,
      mode: 'create',
      userId: undefined,
    });
  };

  // Handle edit user
  const handleEditUser = (userId: number) => {
    setUserFormModal({
      opened: true,
      mode: 'edit',
      userId,
    });
  };

  // Handle delete user
  const handleDeleteUser = (userId: number, email: string) => {
    setDeleteModal({
      opened: true,
      userId,
      userEmail: email,
    });
  };

  const handleConfirmDelete = () => {
    if (deleteModal.userId) {
      deleteUserMutation.mutate(deleteModal.userId, {
        onSuccess: () => {
          setDeleteModal({ opened: false, userId: undefined, userEmail: undefined });
        },
      });
    }
  };

  // Blocking asks first, unblocking works at once (D407)
  const handleToggleBlock = (user: IUserBasic) => {
    if (user.blocked) {
      toggleBlockMutation.mutate({ userId: user.id, data: { blocked: false } });
    } else {
      setUserToBlock(user);
    }
  };

  const handleConfirmBlock = () => {
    if (userToBlock) {
      toggleBlockMutation.mutate(
        { userId: userToBlock.id, data: { blocked: true } },
        { onSuccess: () => setUserToBlock(null) },
      );
    }
  };

  const handleImport = (file: File) => {
    importCsvMutation.mutate(file, {
      onSuccess: (result) => {
        const hasFailedRows = result.errors.length > 0;
        setImportModal({ opened: hasFailedRows, result: hasFailedRows ? result : null });
      },
    });
  };

  // Handle send activation mail
  const handleSendActivationMail = (userId: number) => {
    sendActivationMailMutation.mutate(userId);
  };

  // Handle impersonate user
  const handleImpersonateUser = (userId: number) => {
    impersonateUserMutation.mutate(userId);
  };

  // Handle clean user data
  const handleCleanUserData = (userId: number, email: string) => {
    setCleanDataModal({
      opened: true,
      userId,
      userEmail: email,
    });
  };

  const handleConfirmCleanUserData = () => {
    if (cleanDataModal.userId) {
      cleanUserDataMutation.mutate(cleanDataModal.userId, {
        onSuccess: () => {
          setCleanDataModal({ opened: false, userId: undefined, userEmail: undefined });
        },
      });
    }
  };

  return (
    <>
      <UsersList
        onCreateUser={canCreateUsers ? handleCreateUser : undefined}
        onImportUsers={canCreateUsers ? () => setImportModal({ opened: true, result: null }) : undefined}
        onEditUser={canUpdateUsers ? handleEditUser : undefined}
        onDeleteUser={canDeleteUsers ? handleDeleteUser : undefined}
        onToggleBlock={canBlockUsers ? handleToggleBlock : undefined}
        onSendActivationMail={canUpdateUsers ? handleSendActivationMail : undefined}
        onImpersonateUser={canImpersonateUsers ? handleImpersonateUser : undefined}
        onCleanUserData={canUpdateUsers ? handleCleanUserData : undefined}
        permissions={{
          canCreate: canCreateUsers,
          canUpdate: canUpdateUsers,
          canDelete: canDeleteUsers,
          // One right for both directions: the block route needs admin.user.block.
          canBlock: canBlockUsers,
          canImpersonate: canImpersonateUsers,
        }}
      />
      
      <UserFormModal
        opened={userFormModal.opened}
        onClose={() => setUserFormModal({ opened: false, mode: 'create', userId: undefined })}
        mode={userFormModal.mode}
        userId={userFormModal.userId}
      />

      <DeleteUserModal
        opened={deleteModal.opened}
        onClose={() => setDeleteModal({ opened: false, userId: undefined, userEmail: undefined })}
        onConfirm={handleConfirmDelete}
        userEmail={deleteModal.userEmail || ''}
        isLoading={deleteUserMutation.isPending}
      />

      <CleanUserDataModal
        opened={cleanDataModal.opened}
        onClose={() => setCleanDataModal({ opened: false, userId: undefined, userEmail: undefined })}
        onConfirm={handleConfirmCleanUserData}
        userEmail={cleanDataModal.userEmail || ''}
        isLoading={cleanUserDataMutation.isPending}
      />

      <BlockUserModal
        user={userToBlock ? { name: displayNameOf(userToBlock), email: userToBlock.email } : null}
        onClose={() => setUserToBlock(null)}
        onConfirm={handleConfirmBlock}
        isLoading={toggleBlockMutation.isPending}
      />

      <ImportUsersCsvModal
        opened={importModal.opened}
        onClose={() => setImportModal({ opened: false, result: null })}
        onConfirm={handleImport}
        isLoading={importCsvMutation.isPending}
        result={importModal.result}
      />
    </>
  );
} 