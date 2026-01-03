import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

const BulkGradingDashboard = () => {
  const { id: assignmentId } = useParams();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log('BulkGradingDashboard mounted with assignmentId:', assignmentId);
    setLoading(false);
  }, [assignmentId]);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <h1 className="text-3xl font-bold">Bulk Grading Dashboard</h1>
      <p>Assignment ID: {assignmentId}</p>
      <p>This is a simplified test version.</p>
    </div>
  );
};

export default BulkGradingDashboard;