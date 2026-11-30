import { ArrowLeft, SearchX } from 'lucide-react'
import { Link } from 'react-router'

import { FullPageState } from '@/components/FullPageState'
import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <FullPageState
      icon={<SearchX />}
      title="Page not found"
      message="The page you asked for does not exist or has moved."
      action={
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft aria-hidden="true" />
            Back to Dashboard
          </Link>
        </Button>
      }
    />
  )
}
