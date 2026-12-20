import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';
import InviteOnly from '@/components/InviteOnly';
import { findInvite } from '@/lib/invites';

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export default async function RegisterPage({ searchParams }: Props) {
  const session = await auth();
  if (session?.user) redirect('/dashboard');

  const { token } = await searchParams;
  const invite = typeof token === 'string' ? await findInvite(token) : null;
  if (!invite) return <InviteOnly />;
  return <AuthForm mode="register" invite={{ token: token as string, email: invite.email }} />;
}
