
'use client' // Error components must be Client Components
 
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import { Terminal } from 'lucide-react'
 
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error(error)
  }, [error])
  
  // Check for the specific Firebase configuration error
  if (error.message.includes('Firebase `databaseURL` is missing')) {
     return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
        <Card className="max-w-xl w-full">
          <CardHeader>
            <CardTitle>Firebase Configuration Needed</CardTitle>
            <CardDescription>
              Your application needs to be connected to a Firebase Realtime Database to function.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <Terminal className="h-4 w-4" />
              <AlertTitle>Action Required</AlertTitle>
              <AlertDescription>
                <p>Please add your Firebase project's Realtime Database URL to the <strong>.env</strong> file at the root of your project.</p>
                <code className="block bg-muted p-2 rounded-md my-2 text-sm">
                  NEXT_PUBLIC_FIREBASE_DATABASE_URL=https://&lt;YOUR-PROJECT-ID&gt;.firebaseio.com
                </code>
                <p className="mt-2">You can find this value in your Firebase project settings.</p>
                <p className="font-semibold mt-2">Important: After updating the file, you must restart the development server.</p>
              </AlertDescription>
            </Alert>
          </CardContent>
           <CardFooter>
            <Button onClick={() => reset()} className="w-full">
                Try again
            </Button>
          </CardFooter>
        </Card>
      </div>
    )
  }
 
  // Generic error fallback
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <Card className="max-w-xl text-center">
        <CardHeader>
            <CardTitle>Something went wrong!</CardTitle>
            <CardDescription>{error.message}</CardDescription>
        </CardHeader>
        <CardContent>
            <Button onClick={() => reset()}>
                Try again
            </Button>
        </CardContent>
      </Card>
    </div>
  )
}
