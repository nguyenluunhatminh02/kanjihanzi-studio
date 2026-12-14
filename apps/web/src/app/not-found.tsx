'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { FileQuestion } from 'lucide-react';

/**
 * Custom 404 page — ink-paper aesthetic consistent with the app.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="max-w-md w-full">
        <CardHeader>
          <div className="flex items-center gap-3">
            <FileQuestion className="h-6 w-6 text-muted-foreground" />
            <CardTitle>Page not found</CardTitle>
          </div>
          <CardDescription>
            The page you are looking for does not exist or has been moved.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Try starting from the home page or check the URL.
          </p>
        </CardContent>
        <CardFooter>
          <Button onClick={() => (window.location.href = '/')}>Go home</Button>
        </CardFooter>
      </Card>
    </div>
  );
}
