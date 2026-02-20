import React, { useState, useEffect } from 'react';
import { Network, AlertTriangle, Users, TrendingUp, Activity } from 'lucide-react';
import axios from 'axios';

interface GraphStats {
  type: string;
  count: number;
  avgRiskScore: number;
  maxRiskScore: number;
}

interface GraphInsight {
  insightId: string;
  insightType: string;
  entityId?: string;
  entityType?: string;
  riskScore: number;
  details: any;
  detectedAt: string;
}

const GraphAnalytics: React.FC = () => {
  const [stats, setStats] = useState<GraphStats[]>([]);
  const [communities, setCommunities] = useState<GraphInsight[]>([]);
  const [anomalies, setAnomalies] = useState<GraphInsight[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchGraphData();
  }, []);

  const fetchGraphData = async () => {
    try {
      setLoading(true);
      
      // Fetch stats
      const statsRes = await axios.get('/api/graph/stats');
      setStats(statsRes.data.stats || []);

      // Fetch communities
      const commRes = await axios.get('/api/graph/communities');
      setCommunities(commRes.data || []);

      // Fetch anomalies
      const anomRes = await axios.get('/api/graph/approval-anomalies');
      setAnomalies(anomRes.data || []);

      setLoading(false);
    } catch (error) {
      console.error('Error fetching graph data:', error);
      setLoading(false);
    }
  };

  const getRiskBadgeColor = (score: number) => {
    if (score >= 80) return 'bg-red-100 text-red-800';
    if (score >= 60) return 'bg-orange-100 text-orange-800';
    if (score >= 40) return 'bg-yellow-100 text-yellow-800';
    return 'bg-green-100 text-green-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <Activity className="w-12 h-12 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Loading graph analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Network className="w-8 h-8 text-blue-600" />
            Graph-Based Fraud Detection
          </h1>
          <p className="text-gray-600 mt-2">
            Network analysis revealing fraud rings, collusion patterns, and suspicious clusters
          </p>
        </div>
        <button
          onClick={fetchGraphData}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Refresh Data
        </button>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <div key={stat.type} className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-gray-600 capitalize">
                {stat.type.replace('_', ' ')}
              </h3>
              {stat.type === 'suspicious_community' && <Users className="w-5 h-5 text-purple-600" />}
              {stat.type === 'approval_anomaly' && <AlertTriangle className="w-5 h-5 text-orange-600" />}
              {stat.type === 'fraud_ring' && <Network className="w-5 h-5 text-red-600" />}
            </div>
            <div className="space-y-2">
              <p className="text-3xl font-bold text-gray-900">{stat.count}</p>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-gray-600">Avg Risk:</span>
                <span className={`font-semibold px-2 py-1 rounded ${getRiskBadgeColor(stat.avgRiskScore)}`}>
                  {stat.avgRiskScore.toFixed(1)}
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* Neo4j Access Card */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg shadow-md p-6 text-white">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium">Neo4j Graph Browser</h3>
            <Network className="w-5 h-5" />
          </div>
          <a
            href="http://localhost:7474"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-2 px-4 py-2 bg-white text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
          >
            Open Graph Browser →
          </a>
        </div>
      </div>

      {/* Suspicious Communities */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center gap-3 mb-6">
          <Users className="w-6 h-6 text-purple-600" />
          <h2 className="text-xl font-bold text-gray-900">Suspicious Communities</h2>
          <span className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm font-medium">
            {communities.length}
          </span>
        </div>

        {communities.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No suspicious communities detected</p>
        ) : (
          <div className="space-y-4">
            {communities.map((community) => {
              const details = typeof community.details === 'string' 
                ? JSON.parse(community.details) 
                : community.details.value 
                ? JSON.parse(community.details.value)
                : community.details;
              
              return (
                <div key={community.insightId} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-gray-900">
                          Community #{details.community_id}
                        </h3>
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRiskBadgeColor(community.riskScore)}`}>
                          Risk: {community.riskScore.toFixed(0)}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Members:</span>
                          <span className="ml-2 font-semibold text-gray-900">{details.size}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Density:</span>
                          <span className="ml-2 font-semibold text-gray-900">{details.density.toFixed(3)}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Avg Degree:</span>
                          <span className="ml-2 font-semibold text-gray-900">{details.avg_degree}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <p className="text-xs text-gray-500">
                      Detected: {new Date(community.detectedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Approval Anomalies */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center gap-3 mb-6">
          <AlertTriangle className="w-6 h-6 text-orange-600" />
          <h2 className="text-xl font-bold text-gray-900">Approval Anomalies</h2>
          <span className="px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-sm font-medium">
            {anomalies.length}
          </span>
        </div>

        {anomalies.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No approval anomalies detected</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Approver
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Vendors
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Approvals
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Risk Score
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {anomalies.map((anomaly) => {
                  const details = typeof anomaly.details === 'string' 
                    ? JSON.parse(anomaly.details) 
                    : anomaly.details.value 
                    ? JSON.parse(anomaly.details.value)
                    : anomaly.details;
                  
                  return (
                    <tr key={anomaly.insightId} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {details.approver_name}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{details.vendor_count}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{details.approval_count}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          ${details.total_approved.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getRiskBadgeColor(anomaly.riskScore)}`}>
                          {anomaly.riskScore.toFixed(0)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Info Card */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <div className="flex items-start gap-3">
          <TrendingUp className="w-5 h-5 text-blue-600 mt-1" />
          <div>
            <h3 className="font-semibold text-blue-900 mb-2">About Graph-Based Detection</h3>
            <p className="text-sm text-blue-800 mb-3">
              This system uses Neo4j graph database and NetworkX algorithms to detect:
            </p>
            <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
              <li><strong>Fraud Rings:</strong> Employee-vendor collusion through frequent transactions</li>
              <li><strong>Suspicious Communities:</strong> Tightly connected groups using Louvain algorithm</li>
              <li><strong>Approval Anomalies:</strong> Approvers with concentrated vendor relationships</li>
              <li><strong>Circular Payments:</strong> Money flow cycles indicating potential fraud</li>
            </ul>
            <p className="text-sm text-blue-800 mt-3">
              Analysis runs every 5 minutes automatically. For detailed network visualization, 
              open the <a href="http://localhost:7474" target="_blank" rel="noopener noreferrer" className="underline font-medium">Neo4j Browser</a>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GraphAnalytics;
