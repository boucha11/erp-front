import { RoleProvider } from '@/components/RoleContext'

export default function GmaoLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleProvider>
      <div className="gmao-module">{children}</div>
    </RoleProvider>
  )
}
